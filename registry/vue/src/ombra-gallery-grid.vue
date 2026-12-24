<!--
The default layout: columns of equal width, each tile in its item's `frame`, stacked without gaps.
Each photo goes to the shortest column, so Tab and the viewer's slides follow the item order. Give
each item a `frame` of its `width / height` for an uncropped masonry.
-->
<script setup lang="ts">
import { cn } from "cn";
import { computed, normalizeClass, useAttrs } from "vue";

import { MASONRY_GRID, frameRatio, masonryClasses } from "../../ombra/gallery-layout";
import { useOmbraGalleryItems } from "./ombra-context";
import OmbraGalleryTile from "./ombra-gallery-tile.vue";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const items = useOmbraGalleryItems();
const tiles = computed(() => masonryClasses(items.value.map((item) => frameRatio(item.frame))));
</script>

<template>
  <div data-slot="ombra-gallery-grid" :class="cn(MASONRY_GRID, normalizeClass(attrs.class))">
    <OmbraGalleryTile
      v-for="(item, index) in items"
      :key="item.id"
      :item="item"
      sizes="(min-width: 768px) 33vw, 50vw"
      :class="tiles[index]"
    />
  </div>
</template>
