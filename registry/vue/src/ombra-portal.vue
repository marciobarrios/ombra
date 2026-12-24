<!--
Runs the viewer: the morphs, the pull to dismiss, the keyboard and the chrome. It mounts its parts
in the body while the viewer is open. One portal per root.
-->
<script setup lang="ts">
import { chromeReducer } from "@useombra/core/chrome-tap";
import type { ChromeVisibility } from "@useombra/core/chrome-tap";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { MorphSettings } from "@useombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@useombra/core/morph-fallback";
import { createViewer, gestureReducer, initialGestures } from "@useombra/core/viewer";
import type { GestureAction } from "@useombra/core/viewer";
import { computed, nextTick, onMounted, onUnmounted, provide, shallowRef, watch } from "vue";

import { useEffects } from "./effects";
import { ViewerKey, useOmbraRoot } from "./ombra-context";

const context = useOmbraRoot();
const { root } = context;
const effect = useEffects();

const chrome = shallowRef<ChromeVisibility>("shown");
const gestures = shallowRef(initialGestures);
const track = shallowRef<HTMLElement | null>(null);

// Bumped when this session falls back to a cheaper morph, so `engine` reads it again.
const fallbacks = shallowRef(0);

onMounted(() => {
  const stop = subscribeMorphFallback(() => {
    fallbacks.value += 1;
  });

  onUnmounted(stop);
});

// The morph asked for, or the cheaper one this session fell back to.
const engine = computed(() => {
  void fallbacks.value;

  return context.reduced
    ? "fade"
    : sessionMorphEngine(context.morph, morphFallbackSnapshot(), context.morphFallback);
});

// Bumped as a zoom surface mounts or leaves, so `surface` looks for it again.
const zooms = shallowRef(0);

onMounted(() => {
  const stop = root.subscribeZoom(() => {
    zooms.value += 1;
  });

  onUnmounted(stop);
});

// The active slide's zoom surface. It mounts after its slide, and a slide can lose it.
const surface = computed(() => {
  void zooms.value;

  const { activeId } = context.gallery;

  return activeId === null ? null : root.zoomFor(activeId);
});

const viewing = computed(() => isOpen(context.gallery));
const phase = computed(() => context.gallery.phase);

const settingsNow = (): MorphSettings => ({
  phase: context.gallery.phase,
  ids: context.gallery.itemIds,
  index: Math.max(0, activeIndex(context.gallery)),
  engine: context.morph,
  fallback: context.morphFallback,
  reduced: context.reduced,
  slow: context.slow,
  spring: false,
});

// A box the core reads, outside Vue's tracking.
const settings: Cell<MorphSettings> = { current: settingsNow() };

watch(
  settingsNow,
  (next) => {
    settings.current = next;
  },
  { flush: "pre" },
);

const sendGesture = (action: GestureAction) => {
  gestures.value = gestureReducer(gestures.value, action);
};

const viewer = createViewer({
  settings,
  parts: { current: root },
  chrome: {
    get current() {
      return chrome.value;
    },
  },
  sendChrome: (action) => {
    chrome.value = chromeReducer(chrome.value, action);
  },
  send: context.send,
  // A view transition captures the page once its update settles: Vue has patched it by then.
  commit: async (action) => {
    context.send(action);
    await nextTick();
  },
  onZoomChange: (above) => {
    sendGesture({ type: above ? "zoom-entered" : "zoom-left" });
  },
  onPullChange: (held) => {
    sendGesture({ type: held ? "pull-started" : "pull-ended" });
  },
});

const { driver } = viewer;

context.viewer.current = viewer;

provide(ViewerKey, {
  viewer,
  get attributes() {
    return {
      "data-engine": engine.value,
      "data-phase": phase.value,
      "data-chrome": chrome.value,
      "data-zoomed": gestures.value.zoomed ? "true" : "false",
      "data-pulling": gestures.value.pulling ? "true" : "false",
    };
  },
  get zoomable() {
    return surface.value !== null;
  },
  get zoomed() {
    return gestures.value.zoomed;
  },
});

// These run in this order after each render, once the parts' own have run. It is the order
// `viewer.ts` asks for, so keep it.
effect(
  () => [viewing.value],
  () => (viewing.value ? viewer.guardPageZoom() : undefined),
);

// A zoom ends with the surface it was on.
effect(
  () => [context.gallery.activeId, surface.value],
  () => {
    viewer.rendered(context.gallery.activeId);
  },
);

effect(
  () => [context.gallery.epoch, phase.value],
  () => driver.run(phase.value),
);

let shown = false;

// The dialog is off the page by now, so the page can take focus again.
effect(
  () => [viewing.value],
  () => {
    if (shown && !viewing.value) driver.returnFocus();

    shown = viewing.value;
  },
);

effect(
  () => [],
  () =>
    root.subscribeSlides(() => {
      track.value = root.slides()?.element ?? null;
    }),
);

effect(
  () => [context.gallery, gestures.value, track.value],
  () => {
    viewer.bindGestures();
  },
);

effect(
  () => [viewing.value],
  () => (viewing.value ? driver.watchInput() : undefined),
);

onUnmounted(() => {
  viewer.unbindGestures();
  driver.destroy();

  // A replacement portal has already set its own.
  if (context.viewer.current === viewer) context.viewer.current = null;
});
</script>

<!-- The element stays in the body while the viewer is closed. The parts would otherwise mount
before it moved there, and a scroller that moves in the page loses its scroll position. -->
<template>
  <Teleport to="body">
    <div data-slot="ombra-portal">
      <slot v-if="viewing" />
    </div>
  </Teleport>
</template>
