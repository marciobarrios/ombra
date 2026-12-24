<!--
A justified mosaic layout for `OmbraGallery`: rows of equal height that fill the width, each photo in
its own frame, in reading order, with a "+N" tile when `max` leaves photos out. Plain CSS flexbox, so
it reflows at any width. Set `--ombra-row-height` on it or on an ancestor to change the row height.
-->
<script setup lang="ts">
import { activeIndex } from "@useombra/core/gallery-state";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";
import { computed, normalizeClass, useAttrs } from "vue";

import {
  frameRatio,
  overflowIndex,
  overflowLayout,
  ratioClasses,
} from "../../ombra/gallery-layout";
import { useOmbraGalleryItems, useOmbraRoot } from "./ombra-context";
import OmbraGalleryTile from "./ombra-gallery-tile.vue";

defineOptions({ inheritAttrs: false });

const { max, overflowLabel = (hidden) => `${hidden} more photos` } = defineProps<{
  /** The most tiles to show, the overflow tile included. Leave it out to show every photo. */
  max?: number;
  /** The overflow tile's accessible name. */
  overflowLabel?: (hidden: number) => string;
}>();

// Each tile grows in proportion to its width over height, so every tile in a row stretches to the
// same height. The trailing spacer takes the last row's spare width, so that row keeps the target
// height instead of stretching. `--ombra-row-height` overrides the responsive default at every
// width. Here and not in the template, where Tailwind would read the quotes with their escapes.
const ROWS =
  "flex flex-wrap items-start gap-2 [--ombra-mosaic-row:var(--ombra-row-height,8rem)] after:grow-[1000] after:content-[''] md:[--ombra-mosaic-row:var(--ombra-row-height,12rem)]";

const SIZES = "(min-width: 768px) 40vw, 70vw";

// The tile grows by its ratio from a width of its ratio times the row height, and keeps that
// ratio. A row of one wide photo on a narrow screen would stretch far past the target height.
// The cap crops it instead: the thumbnail is a cover crop anyway.
function tileClasses(item: OmbraGalleryItem): string {
  return cn(
    "max-h-[calc(var(--ombra-mosaic-row)*1.5)] grow-(--ombra-ratio) basis-[calc(var(--ombra-ratio)*var(--ombra-mosaic-row))]",
    ratioClasses(frameRatio(item.frame)),
  );
}

const attrs = useAttrs();
const items = useOmbraGalleryItems();
const context = useOmbraRoot();
const closed = computed(() => context.gallery.phase === "closed");
const layout = computed(() => overflowLayout(items.value.length, max));

const firstHidden = computed(() =>
  layout.value.hidden > 0 ? items.value[layout.value.regular] : undefined,
);

const overflow = computed(() => {
  const openIndex = closed.value ? -1 : activeIndex(context.gallery);

  return items.value[overflowIndex(openIndex, layout.value.regular, items.value.length)];
});
</script>

<template>
  <div data-slot="ombra-mosaic" :class="cn(ROWS, normalizeClass(attrs.class))">
    <OmbraGalleryTile
      v-for="item in items.slice(0, layout.regular)"
      :key="item.id"
      :item="item"
      :sizes="SIZES"
      :class="tileClasses(item)"
    />
    <!-- The tile keeps the first hidden photo's shape while it shows another one, so the rows behind
    the open viewer don't reflow. Its photo is a cover crop. -->
    <OmbraGalleryTile
      v-if="firstHidden && overflow"
      :item="overflow"
      :sizes="SIZES"
      :aria-label="overflowLabel(layout.hidden)"
      data-overflow=""
      :class="tileClasses(firstHidden)"
    >
      <!-- Hidden while the viewer is open, so the close lands on the bare photo and the count fades
      back in after it. -->
      <span
        aria-hidden="true"
        data-slot="ombra-mosaic-count"
        :class="
          cn(
            'absolute inset-0 grid place-items-center rounded-[inherit] bg-black/50 text-2xl font-medium text-white tabular-nums transition-opacity duration-200 motion-reduce:transition-none',
            !closed && 'opacity-0',
          )
        "
        >+{{ layout.hidden }}</span
      >
    </OmbraGalleryTile>
  </div>
</template>
