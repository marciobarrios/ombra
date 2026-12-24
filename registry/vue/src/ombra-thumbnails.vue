<!--
The thumbnail strip: a horizontal scroller around `OmbraThumbnail`s. It keeps the active one in view,
snaps once the thumbnails overflow it, and then fades a cue in at each end with more beyond. Name it
with `aria-label` in the reader's language. With fewer than two items it renders nothing.
-->
<script setup lang="ts">
import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";
import { cn } from "cn";
import { computed, normalizeClass, provide, shallowRef, useAttrs } from "vue";

import { useEffects } from "./effects";
import { StripKey, useOmbraRoot } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const context = useOmbraRoot();
const effect = useEffects();
const single = computed(() => context.gallery.itemIds.length < 2);

const overflowing = shallowRef(false);
const ready = shallowRef(false);
const strip = shallowRef<HTMLElement | null>(null);
const row = shallowRef<HTMLElement | null>(null);

const controller = createThumbnailStrip((overflows) => {
  overflowing.value = overflows;
});

provide(StripKey, controller.watch);

// After the open's first frame, which does as little as it can (MAR-599).
effect(
  () => [strip.value, row.value],
  () => {
    const nodes = { strip: strip.value, row: row.value };
    let stop: (() => void) | undefined;

    const opening = setTimeout(() => {
      if (!nodes.strip || !nodes.row) return;

      stop = controller.bind(nodes.strip, nodes.row);
      ready.value = true;
    });

    return () => {
      clearTimeout(opening);
      stop?.();
    };
  },
);

effect(
  () => [context.gallery.activeId, context.gallery.phase, overflowing.value, ready.value],
  () => {
    controller.centre(context.reduced ? "auto" : "smooth");
  },
);

// The cues fade on the strip's scroll timeline: the start one in over the first 20px, the end one
// out over the last 20px. They show only while the strip overflows, motion is allowed and the
// browser has scroll timelines. The `ombra-edge-fade` keyframe ships in Ombra's CSS.
const CUE =
  "pointer-events-none absolute inset-y-1 z-1 hidden w-5 animate-ombra-edge-fade [animation-timeline:--ombra-strip]";

const CUE_SHOWN =
  "motion-safe:supports-[(animation-timeline:--ombra-strip)_and_(scroll-timeline:--ombra-strip_inline)_and_(timeline-scope:--ombra-strip)_and_(animation-range:calc(100%_-_20px)_100%)]:block";
</script>

<template>
  <div
    v-if="!single"
    data-slot="ombra-thumbnails-frame"
    class="relative min-w-0 [timeline-scope:--ombra-strip]"
  >
    <nav
      v-bind="{ ...attrs, class: undefined }"
      ref="strip"
      data-slot="ombra-thumbnails"
      :data-overflowing="overflowing ? 'true' : 'false'"
      :class="
        cn(
          'touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          overflowing && 'snap-x snap-mandatory',
          normalizeClass(attrs.class),
        )
      "
    >
      <!-- Half a default thumbnail each side, so the first and last can rest centred. -->
      <div
        ref="row"
        data-slot="ombra-thumbnails-row"
        :class="
          cn(
            'mx-auto flex w-max gap-2',
            overflowing ? 'px-[max(0.25rem,calc(50%-1.375rem))]' : 'px-1',
          )
        "
      >
        <slot />
      </div>
    </nav>
    <!-- The strip's scroll timeline runs from its start edge, the right one right to left. -->
    <span
      data-slot="ombra-strip-edge-start"
      aria-hidden="true"
      :class="
        cn(
          CUE,
          overflowing && CUE_SHOWN,
          'start-0 bg-[linear-gradient(to_right,var(--ombra-surface),transparent)] [animation-range:0px_20px] rtl:bg-[linear-gradient(to_left,var(--ombra-surface),transparent)]',
        )
      "
    ></span>
    <span
      data-slot="ombra-strip-edge-end"
      aria-hidden="true"
      :class="
        cn(
          CUE,
          overflowing && CUE_SHOWN,
          'end-0 bg-[linear-gradient(to_left,var(--ombra-surface),transparent)] [animation-direction:reverse] [animation-range:calc(100%_-_20px)_100%] rtl:bg-[linear-gradient(to_right,var(--ombra-surface),transparent)]',
        )
      "
    ></span>
  </div>
</template>
