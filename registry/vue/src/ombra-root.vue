<!--
Holds the gallery's state and the items its parts register, and opens and closes the dialog.
Renders no element of its own.
-->
<script setup lang="ts">
import { createGalleryRoot } from "@useombra/core/gallery-root";
import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
import type { GalleryAction } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";
import type { Viewer } from "@useombra/core/viewer";
import { Dialog } from "@ui-sdk/vue/dialog";
import { computed, onMounted, onUnmounted, provide, shallowRef, watch } from "vue";

import { provideEffects } from "./effects";
import { RootKey } from "./ombra-context";

const props = withDefaults(
  defineProps<{
    /** The collection, in navigation order. */
    itemIds: readonly string[];
    /** The morph between a trigger and the viewer. Reduced motion always fades. */
    morph?: MorphEngine;
    /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
    morphFallback?: OmbraMorphFallback;
    /** Triples every morph's duration, to inspect one frame by frame. */
    slow?: boolean;
  }>(),
  { morph: "flip", morphFallback: "auto", slow: false },
);

const effect = provideEffects();

const REDUCED = "(prefers-reduced-motion: reduce)";
const reduced = shallowRef(typeof window !== "undefined" && window.matchMedia(REDUCED).matches);

onMounted(() => {
  const query = window.matchMedia(REDUCED);

  const follow = () => {
    reduced.value = query.matches;
  };

  follow();
  query.addEventListener("change", follow);
  onUnmounted(() => {
    query.removeEventListener("change", follow);
  });
});

const viewer: Cell<Viewer | null> = { current: null };
const gallery = shallowRef(createGalleryState());

const send = (action: GalleryAction) => {
  gallery.value = galleryReducer(gallery.value, action);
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

const behavior = (): ScrollBehavior => (reduced.value ? "auto" : "smooth");

provide(RootKey, {
  root,
  get gallery() {
    return gallery.value;
  },
  get morph() {
    return props.morph;
  },
  get morphFallback() {
    return props.morphFallback;
  },
  get slow() {
    return props.slow;
  },
  get reduced() {
    return reduced.value;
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
watch(
  [gallery, () => props.itemIds],
  ([{ phase, activeId, payload }, itemIds]) => {
    root.rendered(
      { phase, activeId, payload, requested: activeId, activeProp: undefined },
      { controlledOpen: false, controlledActive: false, controlledPayload: false, itemIds },
    );
  },
  { flush: "pre", immediate: true },
);

// By content, so a list the parent builds anew with the same IDs registers once.
const itemKey = computed(() => JSON.stringify(props.itemIds));

effect(
  () => [itemKey.value],
  () => {
    const stops = props.itemIds.map((itemId) => root.registerItem(itemId));

    root.flush();

    return () => {
      for (const stop of stops) stop();
    };
  },
);

effect(
  () => [gallery.value],
  () => {
    const { phase, activeId, payload, itemIds } = gallery.value;

    root.committed({
      phase,
      itemIds,
      payload,
      open: undefined,
      defaultOpen: false,
      activeId,
      activeProp: undefined,
    });
  },
);

onUnmounted(() => {
  root.destroy();
});

// The gallery's phase decides when the dialog opens and closes, so UI SDK only asks.
function openChange(next: boolean, details: { cancel: () => void; event?: Event | undefined }) {
  details.cancel();

  if (!next) {
    root.requestClose();

    return;
  }

  const target = details.event?.target;
  const trigger = target instanceof Element ? target.closest("button") : null;

  if (trigger) root.triggerPressed(trigger);
}
</script>

<template>
  <Dialog :open="isOpen(gallery)" @open-change="openChange">
    <slot />
  </Dialog>
</template>
