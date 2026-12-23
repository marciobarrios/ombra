<!--
@component
Holds the gallery's state and the items its parts register, and opens and closes the dialog.
Renders no element of its own.
-->
<script lang="ts">
  import { createGalleryRoot } from "@useombra/core/gallery-root";
  import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
  import type { GalleryAction } from "@useombra/core/gallery-state";
  import type { Cell } from "@useombra/core/live";
  import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
  import type { MorphEngine } from "@useombra/core/types";
  import { navigateTo, stepFrom } from "@useombra/core/viewer";
  import type { Viewer } from "@useombra/core/viewer";
  import { Dialog } from "@ui-sdk/svelte/dialog";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";

  import { setOmbraRoot } from "./ombra-context";

  type Props = {
    /** The collection, in navigation order. */
    itemIds: readonly string[];
    /** The morph between a trigger and the viewer. Reduced motion always fades. */
    morph?: MorphEngine;
    /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
    morphFallback?: OmbraMorphFallback;
    /** Triples every morph's duration, to inspect one frame by frame. */
    slow?: boolean;
    children?: Snippet;
  };

  let {
    itemIds,
    morph = "flip",
    morphFallback = "auto",
    slow = false,
    children,
  }: Props = $props();

  const motion = new MediaQuery("(prefers-reduced-motion: reduce)");
  const viewer: Cell<Viewer | null> = { current: null };

  let gallery = $state.raw(createGalleryState());

  // The core sends from inside effects, which must not come to depend on the state they change.
  const send = (action: GalleryAction) => {
    gallery = galleryReducer(untrack(() => gallery), action);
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

  const behavior = (): ScrollBehavior => (motion.current ? "auto" : "smooth");

  setOmbraRoot({
    root,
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

  // Before the page changes, so the parts' effects read this render's values.
  $effect.pre(() => {
    const { phase, activeId, payload } = gallery;

    root.rendered(
      { phase, activeId, payload, requested: activeId, activeProp: undefined },
      { controlledOpen: false, controlledActive: false, controlledPayload: false, itemIds },
    );
  });

  // By content, so a list the parent builds anew with the same IDs registers once.
  const itemKey = $derived(JSON.stringify(itemIds));

  $effect(() => {
    void itemKey;

    const stops = untrack(() => itemIds.map((itemId) => root.registerItem(itemId)));

    untrack(root.flush);

    return () => {
      for (const stop of stops) stop();
    };
  });

  $effect(() => {
    const { phase, activeId, payload } = gallery;

    const commit = {
      phase,
      itemIds: gallery.itemIds,
      payload,
      open: undefined,
      defaultOpen: false,
      activeId,
      activeProp: undefined,
    };

    untrack(() => {
      root.committed(commit);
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
