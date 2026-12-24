/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { Dialog } from "@ui-sdk/solid/dialog";
import { createGalleryRoot } from "@useombra/core/gallery-root";
import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
import type { GalleryAction } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";
import type { Viewer } from "@useombra/core/viewer";
import { createMemo, createRenderEffect, createSignal, onCleanup, onSettled } from "solid-js";

import { DEPTH, createPartEffects } from "./effects";
import { RootContext } from "./ombra-context";

export type OmbraRootProps = {
  /** The collection, in navigation order. */
  itemIds: readonly string[];
  /** The morph between a trigger and the viewer. Reduced motion always fades. */
  morph?: MorphEngine;
  /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
  morphFallback?: OmbraMorphFallback;
  /** Triples every morph's duration, to inspect one frame by frame. */
  slow?: boolean;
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

  // The core also sends as a part unmounts, which Solid counts as a write from a component.
  const [gallery, setGallery] = createSignal(createGalleryState(), { ownedWrite: true });

  const send = (action: GalleryAction) => {
    setGallery((state) => galleryReducer(state, action));
  };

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

  // Before the parts' effects, so they read this render's values.
  createRenderEffect(
    () => ({ state: gallery(), itemIds: props.itemIds }),
    ({ state: { phase, activeId, payload }, itemIds }) => {
      root.rendered(
        { phase, activeId, payload, requested: activeId, activeProp: undefined },
        { controlledOpen: false, controlledActive: false, controlledPayload: false, itemIds },
      );
    },
  );

  // By content, so a list the parent builds anew with the same IDs registers once.
  const itemIds = createMemo(() => props.itemIds, {
    equals: (last, next) =>
      last.length === next.length && next.every((itemId, at) => itemId === last[at]),
  });

  effect(
    DEPTH.root,
    () => [itemIds()],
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
    () => [gallery()],
    ([state]) => {
      root.committed({
        phase: state.phase,
        itemIds: state.itemIds,
        payload: state.payload,
        open: undefined,
        defaultOpen: false,
        activeId: state.activeId,
        activeProp: undefined,
      });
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
        root,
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
