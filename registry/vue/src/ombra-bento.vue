<!--
A bento layout for `OmbraGallery`: one large photo and smaller ones around it, with a "+N" tile when
the photos outnumber the tiles. Copy it and edit the templates to change the shape.
-->
<script setup lang="ts">
import { activeIndex } from "@useombra/core/gallery-state";
import { cn } from "cn";
import { computed, normalizeClass, useAttrs } from "vue";

import { bentoLayout, overflowIndex } from "../../ombra/gallery-layout";
import { useOmbraGalleryItems, useOmbraRoot } from "./ombra-context";
import OmbraGalleryTile from "./ombra-gallery-tile.vue";

defineOptions({ inheritAttrs: false });

const { max = 5, overflowLabel = (hidden) => `${hidden} more photos` } = defineProps<{
  /** The most tiles to show, the overflow tile included: 1 to 5. */
  max?: number;
  /** The overflow tile's accessible name. */
  overflowLabel?: (hidden: number) => string;
}>();

// One template per tile count. Tile n takes the nth area letter, so a replacement template
// names its areas a, b, c, d and e. Classes rather than inline styles, so a strict style CSP
// keeps the layout.
const AREAS = [
  "[grid-area:a]",
  "[grid-area:b]",
  "[grid-area:c]",
  "[grid-area:d]",
  "[grid-area:e]",
] as const;

const TEMPLATES = [
  "",
  "grid-cols-1 grid-rows-1 [grid-template-areas:'a']",
  "grid-cols-2 grid-rows-1 [grid-template-areas:'a_b']",
  "grid-cols-[2fr_1fr] grid-rows-2 [grid-template-areas:'a_b'_'a_c']",
  "grid-cols-3 grid-rows-[2fr_1fr] [grid-template-areas:'a_a_a'_'b_c_d']",
  "grid-cols-6 grid-rows-[3fr_2fr] [grid-template-areas:'a_a_a_b_b_b'_'c_c_d_d_e_e']",
] as const;

const attrs = useAttrs();
const items = useOmbraGalleryItems();
const context = useOmbraRoot();
const closed = computed(() => context.gallery.phase === "closed");
const layout = computed(() => bentoLayout(items.value.length, max));

const overflow = computed(() => {
  if (layout.value.hidden === 0) return;

  const openIndex = closed.value ? -1 : activeIndex(context.gallery);

  return items.value[overflowIndex(openIndex, layout.value.regular, items.value.length)];
});
</script>

<template>
  <div
    v-if="layout.tiles > 0"
    data-slot="ombra-bento"
    :data-tiles="layout.tiles"
    :class="
      cn(
        'grid aspect-[4/3] gap-1.5 md:aspect-[16/9]',
        TEMPLATES[layout.tiles],
        normalizeClass(attrs.class),
      )
    "
  >
    <OmbraGalleryTile
      v-for="(item, position) in items.slice(0, layout.regular)"
      :key="item.id"
      :item="item"
      :sizes="position === 0 ? '(min-width: 768px) 50vw, 100vw' : '(min-width: 768px) 25vw, 50vw'"
      :class="AREAS[position]"
    />
    <OmbraGalleryTile
      v-if="overflow"
      :item="overflow"
      sizes="(min-width: 768px) 25vw, 50vw"
      :aria-label="overflowLabel(layout.hidden)"
      data-overflow=""
      :class="AREAS[layout.tiles - 1]"
    >
      <!-- Hidden while the viewer is open, so the close lands on the bare photo and the count fades
      back in after it. -->
      <span
        aria-hidden="true"
        data-slot="ombra-bento-count"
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
