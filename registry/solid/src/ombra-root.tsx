/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { Dialog } from "@ui-sdk/solid/dialog";
import { activeFor, collectionOf, createGalleryRoot } from "@useombra/core/gallery-root";
import type { ResolvedActive, RootCommit, RootItemIds } from "@useombra/core/gallery-root";
import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { RevealResult } from "@useombra/core/reveal-wait";
import type { MorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";
import type { Viewer } from "@useombra/core/viewer";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from "solid-js";

import { registerPullProperty } from "../../ombra/register-pull-property";
import { DEPTH, createPartEffects } from "./effects";
import { RootContext } from "./ombra-context";

registerPullProperty();

export type OmbraRootProps = {
  /**
   * The collection, in navigation order. A function builds it from the payload of the trigger
   * pressed, so one root can hold a gallery per message or post.
   */
  itemIds?: RootItemIds | undefined;
  /** The morph between a trigger and the viewer. Reduced motion always fades. */
  morph?: MorphEngine;
  /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
  morphFallback?: OmbraMorphFallback;
  /** Triples every morph's duration, to inspect one frame by frame. */
  slow?: boolean;
  /** Controlled open state. A closing viewer already counts as closed. */
  open?: boolean | undefined;
  defaultOpen?: boolean;
  /**
   * Called when the viewer asks to open or close. A controlled parent may ignore it, or answer
   * later: a request made from a trigger is kept for about a second.
   */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Controlled active item. */
  activeId?: string | null | undefined;
  defaultActiveId?: string | null | undefined;
  /** Called when the viewer asks to show another item. A controlled parent may ignore it. */
  onActiveIdChange?: ((itemId: string) => void) | undefined;
  /**
   * Brings back an item whose trigger is not mounted, such as a row a virtualized list left out:
   * scroll the list to it. Called when the active item changes while the viewer is open, and when
   * it closes. The close waits a few frames for the trigger, or for a returned Promise first, and
   * morphs onto it. Return `false` when the item cannot be shown, and the close fades at once.
   */
  revealItem?: ((itemId: string) => RevealResult) | undefined;
  /** Controlled payload. Null when no gallery is chosen. */
  payload?: string | null | undefined;
  /** The payload before any trigger is pressed, so a deep-linked viewer opens on its gallery. */
  defaultPayload?: string | null | undefined;
  /**
   * Called when a trigger with another payload asks to open. The open waits for the payload: a
   * controlled parent that keeps its own refuses it.
   */
  onPayloadChange?: ((payload: string) => void) | undefined;
  children?: JSX.Element;
};

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Holds the gallery's state and the items its parts register, and opens and closes the dialog.
 * Renders no element of its own.
 */
export function OmbraRoot(props: OmbraRootProps) {
  const effect = createPartEffects();

  const [reduced, setReduced] = createSignal(
    typeof window !== "undefined" && window.matchMedia(REDUCED).matches,
  );

  onSettled(() => {
    const query = window.matchMedia(REDUCED);

    const follow = () => {
      setReduced(query.matches);
    };

    follow();
    query.addEventListener("change", follow);

    return () => {
      query.removeEventListener("change", follow);
    };
  });

  const viewer: Cell<Viewer | null> = { current: null };

  // The root's own state. A controlled item or payload can differ from the one it holds.
  // The core also sends as a part unmounts, which Solid counts as a write from a component.
  const [own, setOwn] = createSignal(
    untrack(() => createGalleryState(props.defaultActiveId ?? null, props.defaultPayload ?? null)),
    { ownedWrite: true },
  );

  const send = (action: GalleryAction) => {
    setOwn((state) => galleryReducer(state, action));
  };

  const requested = createMemo(() =>
    props.activeId === undefined ? own().activeId : props.activeId,
  );

  const payload = createMemo(() => (props.payload === undefined ? own().payload : props.payload));

  // It remembers the collection the requested item was last seen in, so a controlled item that was
  // removed resolves to its neighbour before the parent has picked one.
  const resolved = createMemo<ResolvedActive>((last) =>
    activeFor(requested(), own().itemIds, last?.seen ?? null),
  );

  const activeId = createMemo(() => resolved().activeId);

  const gallery = createMemo((): GalleryState => {
    const state = own();

    return activeId() === state.activeId && payload() === state.payload
      ? state
      : { ...state, activeId: activeId(), payload: payload() };
  });

  const root = createGalleryRoot({
    send,
    driver: () => viewer.current?.driver ?? null,
    // UI SDK gives a modal dialog's triggers no `aria-expanded`, and the core returns focus.
    owner: () => undefined,
    warn: (message) => {
      console.warn(`Ombra: ${message}`);
    },
  });

  const behavior = (): ScrollBehavior => (reduced() ? "auto" : "smooth");

  // Counts the triggers that mounted. An open needs its item's trigger, so one that mounts late
  // commits again, and an open still waiting on it runs.
  const [mounted, setMounted] = createSignal(0);

  const registerTrigger: typeof root.registerTrigger = (trigger) => {
    setMounted((count) => count + 1);

    return root.registerTrigger(trigger);
  };

  // UI SDK checks that each trigger has a name in a task after it mounts, and the opening morph
  // hides the thumbnail that names one. So a gallery that starts open opens in the task after that.
  // On a page the server rendered, UI SDK queues the check just after this runs, hence two tasks.
  const [named, setNamed] = createSignal(false);

  onSettled(() => {
    let checked = setTimeout(() => {
      checked = setTimeout(() => {
        setNamed(true);
      });
    });

    return () => {
      clearTimeout(checked);
    };
  });

  // A new object for each render that changes any of it, so the root hears of each one.
  const commit = createMemo((): RootCommit => {
    mounted();

    const { phase, itemIds } = own();

    return {
      phase,
      itemIds,
      payload: payload(),
      open: props.open && named(),
      defaultOpen: props.defaultOpen === true && named(),
      activeId: activeId(),
      activeProp: props.activeId,
    };
  });

  // Before the parts' effects, so they read this render's values.
  createRenderEffect(
    () => ({
      commit: commit(),
      requested: requested(),
      props: {
        controlledOpen: props.open !== undefined,
        controlledActive: props.activeId !== undefined,
        controlledPayload: props.payload !== undefined,
        onOpenChange: props.onOpenChange,
        onActiveIdChange: props.onActiveIdChange,
        onPayloadChange: props.onPayloadChange,
        revealItem: props.revealItem,
        itemIds: props.itemIds,
      },
    }),
    (next) => {
      const { phase, activeId: shown, payload: key, activeProp } = next.commit;

      root.rendered(
        { phase, activeId: shown, payload: key, requested: next.requested, activeProp },
        next.props,
      );
    },
  );

  // By content, so a list the parent builds anew with the same IDs registers once.
  const collection = createMemo(() => collectionOf(props.itemIds, payload()) ?? [], {
    equals: (last, next) =>
      last.length === next.length && next.every((itemId, at) => itemId === last[at]),
  });

  effect(
    DEPTH.root,
    () => [collection()],
    ([ids]) => {
      const stops = ids.map((itemId) => root.registerItem(itemId));

      root.flush();

      return () => {
        for (const stop of stops) stop();
      };
    },
  );

  effect(
    DEPTH.root,
    () => [commit()],
    ([latest]) => {
      root.committed(latest);
    },
  );

  const warnUnmatched = (prop: "activeId" | "defaultActiveId", itemId: string) => {
    root.warnOnce(`unmatched:${itemId}`, `${prop} "${itemId}" matches no registered item.`);
  };

  effect(
    DEPTH.root,
    () => [props.activeId, own().itemIds],
    ([itemId, itemIds]) => {
      if (itemId === undefined || itemId === null || itemIds.length === 0) return;

      if (!itemIds.includes(itemId) && resolved().seen?.itemId !== itemId) {
        warnUnmatched("activeId", itemId);
      }
    },
  );

  // Checked once, against the first items that register.
  let defaultChecked = false;

  effect(
    DEPTH.root,
    () => [own().itemIds],
    ([itemIds]) => {
      if (defaultChecked || itemIds.length === 0) return;

      defaultChecked = true;

      const itemId = props.defaultActiveId;

      if (props.activeId !== undefined || itemId === undefined || itemId === null) return;

      if (!itemIds.includes(itemId)) warnUnmatched("defaultActiveId", itemId);
    },
  );

  // The page behind follows the viewer: an active item with no trigger mounted, such as a row a
  // virtualized list left out, asks the consumer to bring it back, so a close finds it in place.
  effect(
    DEPTH.root,
    () => [own().phase, activeId()],
    ([phase, itemId]) => {
      if (phase !== "open" || itemId === null) return;

      if (!root.triggerFor(itemId)) root.revealItem(itemId);
    },
  );

  onCleanup(() => {
    root.destroy();
  });

  // The gallery's phase decides when the dialog opens and closes, so UI SDK only asks.
  const openChange = (
    next: boolean,
    details: { cancel: () => void; event?: Event | undefined },
  ) => {
    details.cancel();

    if (!next) {
      root.requestClose();

      return;
    }

    const target = details.event?.target;
    const trigger = target instanceof Element ? target.closest("button") : null;

    if (trigger) root.triggerPressed(trigger);
  };

  return (
    <RootContext
      value={{
        root: { ...root, registerTrigger },
        get gallery() {
          return gallery();
        },
        get morph() {
          return props.morph ?? "flip";
        },
        get morphFallback() {
          return props.morphFallback ?? "auto";
        },
        get slow() {
          return props.slow ?? false;
        },
        get reduced() {
          return reduced();
        },
        send,
        viewer,
        goTo: (itemId) => {
          if (viewer.current) navigateTo(viewer.current.navigation(), itemId, behavior());
        },
        step: (by) => {
          if (viewer.current) stepFrom(viewer.current.navigation(), by, behavior());
        },
        effect,
      }}
    >
      <Dialog open={isOpen(gallery())} onOpenChange={openChange}>
        {props.children}
      </Dialog>
    </RootContext>
  );
}
