<!--
@component
Holds the gallery's state and the items its parts register, and opens and closes the dialog.
Renders no element of its own.
-->
<script lang="ts">
  import { activeFor, collectionOf, createGalleryRoot } from "@useombra/core/gallery-root";
  import type { LastSeen, RootCommit, RootItemIds } from "@useombra/core/gallery-root";
  import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
  import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
  import type { Cell } from "@useombra/core/live";
  import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
  import type { RevealResult } from "@useombra/core/reveal-wait";
  import type { MorphEngine } from "@useombra/core/types";
  import { navigateTo, stepFrom } from "@useombra/core/viewer";
  import type { Viewer } from "@useombra/core/viewer";
  import { Dialog } from "@ui-sdk/svelte/dialog";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";

  import { registerPullProperty } from "../../ombra/register-pull-property";
  import { setOmbraRoot } from "./ombra-context";

  registerPullProperty();

  type Props = {
    /**
     * The collection, in navigation order. A function builds it from the payload of the trigger
     * pressed, so one root can hold a gallery per message or post.
     */
    itemIds?: RootItemIds;
    /** The morph between a trigger and the viewer. Reduced motion always fades. */
    morph?: MorphEngine;
    /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
    morphFallback?: OmbraMorphFallback;
    /** Triples every morph's duration, to inspect one frame by frame. */
    slow?: boolean;
    /** Controlled open state. A closing viewer already counts as closed. */
    open?: boolean;
    defaultOpen?: boolean;
    /**
     * Called when the viewer asks to open or close. A controlled parent may ignore it, or answer
     * later: a request made from a trigger is kept for about a second.
     */
    onOpenChange?: (open: boolean) => void;
    /** Controlled active item. */
    activeId?: string | null;
    defaultActiveId?: string | null;
    /** Called when the viewer asks to show another item. A controlled parent may ignore it. */
    onActiveIdChange?: (itemId: string) => void;
    /**
     * Brings back an item whose trigger is not mounted, such as a row a virtualized list left out:
     * scroll the list to it. Called when the active item changes while the viewer is open, and
     * when it closes. The close waits a few frames for the trigger, or for a returned Promise
     * first, and morphs onto it. Return `false` when the item cannot be shown, and the close fades
     * at once.
     */
    revealItem?: (itemId: string) => RevealResult;
    /** Controlled payload. Null when no gallery is chosen. */
    payload?: string | null;
    /** The payload before any trigger is pressed, so a deep-linked viewer opens on its gallery. */
    defaultPayload?: string | null;
    /**
     * Called when a trigger with another payload asks to open. The open waits for the payload: a
     * controlled parent that keeps its own refuses it.
     */
    onPayloadChange?: (payload: string) => void;
    children?: Snippet;
  };

  let {
    itemIds,
    morph = "flip",
    morphFallback = "auto",
    slow = false,
    open,
    defaultOpen = false,
    onOpenChange,
    activeId: activeProp,
    defaultActiveId = null,
    onActiveIdChange,
    revealItem,
    payload: payloadProp,
    defaultPayload = null,
    onPayloadChange,
    children,
  }: Props = $props();

  const motion = new MediaQuery("(prefers-reduced-motion: reduce)");
  const viewer: Cell<Viewer | null> = { current: null };

  // The root's own state. A controlled item or payload can differ from the one it holds.
  let own = $state.raw(untrack(() => createGalleryState(defaultActiveId, defaultPayload)));

  // The core sends from inside effects, which must not come to depend on the state they change.
  const send = (action: GalleryAction) => {
    own = galleryReducer(untrack(() => own), action);
  };

  const requested = $derived(activeProp === undefined ? own.activeId : activeProp);
  const payload = $derived(payloadProp === undefined ? own.payload : payloadProp);

  // The collection the requested item was last seen in, so a controlled item that was removed
  // resolves to its neighbour before the parent has picked one.
  let seen: LastSeen = null;

  const activeId = $derived.by(() => {
    const resolved = activeFor(requested, own.itemIds, seen);

    seen = resolved.seen;

    return resolved.activeId;
  });

  const gallery = $derived<GalleryState>(
    activeId === own.activeId && payload === own.payload ? own : { ...own, activeId, payload },
  );

  const root = createGalleryRoot({
    send,
    driver: () => viewer.current?.driver ?? null,
    // UI SDK gives a modal dialog's triggers no `aria-expanded`, and the core returns focus.
    owner: () => undefined,
    warn: (message) => {
      console.warn(`Ombra: ${message}`);
    },
  });

  // Counts the triggers that mounted. An open needs its item's trigger, so one that mounts late
  // commits again, and an open still waiting on it runs.
  let mounted = $state(0);

  const registerTrigger: typeof root.registerTrigger = (trigger) => {
    mounted = untrack(() => mounted) + 1;

    return root.registerTrigger(trigger);
  };

  const behavior = (): ScrollBehavior => (motion.current ? "auto" : "smooth");

  setOmbraRoot({
    root: { ...root, registerTrigger },
    get gallery() {
      return gallery;
    },
    get morph() {
      return morph;
    },
    get morphFallback() {
      return morphFallback;
    },
    get slow() {
      return slow;
    },
    get reduced() {
      return motion.current;
    },
    send,
    viewer,
    goTo: (itemId) => {
      if (viewer.current) navigateTo(viewer.current.navigation(), itemId, behavior());
    },
    step: (by) => {
      if (viewer.current) stepFrom(viewer.current.navigation(), by, behavior());
    },
  });

  // UI SDK checks that each trigger has a name in a task after it mounts, and the opening morph hides
  // the thumbnail that names one. So a gallery that starts open opens in the task after that check.
  let named = $state(false);

  $effect(() => {
    const checked = setTimeout(() => {
      named = true;
    });

    return () => {
      clearTimeout(checked);
    };
  });

  const commitNow = (): RootCommit => ({
    phase: own.phase,
    itemIds: own.itemIds,
    payload,
    open: open && named,
    defaultOpen: defaultOpen && named,
    activeId,
    activeProp,
  });

  // What the parts last rendered. State, so a change made by an effect commits in the next render,
  // once the parts have it too, and not halfway through this one.
  let commit = $state.raw(untrack(commitNow));

  // Before the page changes, so the parts' effects read this render's values.
  $effect.pre(() => {
    void mounted;

    root.rendered(
      { phase: own.phase, activeId, payload, requested, activeProp },
      {
        controlledOpen: open !== undefined,
        controlledActive: activeProp !== undefined,
        controlledPayload: payloadProp !== undefined,
        onOpenChange,
        onActiveIdChange,
        onPayloadChange,
        revealItem,
        itemIds,
      },
    );
    commit = commitNow();
  });

  const collection = $derived(collectionOf(itemIds, payload));

  // By content, so a list the parent builds anew with the same IDs registers once.
  const itemKey = $derived(JSON.stringify(collection));

  $effect(() => {
    void itemKey;

    const stops = untrack(() => (collection ?? []).map((itemId) => root.registerItem(itemId)));

    untrack(root.flush);

    return () => {
      for (const stop of stops) stop();
    };
  });

  $effect(() => {
    const latest = commit;

    untrack(() => {
      root.committed(latest);
    });
  });

  const warnUnmatched = (prop: "activeId" | "defaultActiveId", itemId: string) => {
    root.warnOnce(`unmatched:${itemId}`, `${prop} "${itemId}" matches no registered item.`);
  };

  $effect(() => {
    if (activeProp === undefined || activeProp === null || own.itemIds.length === 0) return;

    if (!own.itemIds.includes(activeProp) && seen?.itemId !== activeProp) {
      warnUnmatched("activeId", activeProp);
    }
  });

  // Checked once, against the first items that register.
  let defaultChecked = false;

  $effect(() => {
    if (defaultChecked || own.itemIds.length === 0) return;

    defaultChecked = true;

    if (activeProp !== undefined || defaultActiveId === null) return;

    if (!own.itemIds.includes(defaultActiveId)) warnUnmatched("defaultActiveId", defaultActiveId);
  });

  const phase = $derived(own.phase);

  // The page behind follows the viewer: an active item with no trigger mounted, such as a row a
  // virtualized list left out, asks the consumer to bring it back, so a close finds it in place.
  $effect(() => {
    if (phase !== "open" || activeId === null) return;

    const itemId = activeId;

    untrack(() => {
      if (!root.triggerFor(itemId)) root.revealItem(itemId);
    });
  });

  $effect(() => () => {
    root.destroy();
  });
</script>

<!-- The gallery's phase decides when the dialog opens and closes, so UI SDK only asks. -->
<Dialog
  open={isOpen(gallery)}
  onOpenChange={(next, details) => {
    details.cancel();

    if (!next) {
      root.requestClose();

      return;
    }

    const target = details.event?.target;
    const trigger = target instanceof Element ? target.closest("button") : null;

    if (trigger) root.triggerPressed(trigger);
  }}
>
  {@render children?.()}
</Dialog>
