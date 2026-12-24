<!--
The default gallery: an optional recipe built only from Ombra's public parts. Copy it and edit the
markup to move, replace or leave out any part. The default slot replaces the triggers' layout: pass
`OmbraBento`, `OmbraMosaic` or your own triggers, which read the items with `useOmbraGalleryItems()`.
`OmbraRoot`'s other props and events go to the root.
-->
<script setup lang="ts">
import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";
import { computed, normalizeClass, provide, useAttrs } from "vue";

import { GalleryItemsKey } from "./ombra-context";
import OmbraGalleryGrid from "./ombra-gallery-grid.vue";
import OmbraGalleryViewer from "./ombra-gallery-viewer.vue";
import OmbraRoot from "./ombra-root.vue";

defineOptions({ inheritAttrs: false });

const { items, thumbnails = true } = defineProps<{
  /** Each item's `id` is its stable identity: a reorder keeps the open photo open. */
  items: readonly OmbraGalleryItem[];
  /** Shows the thumbnail strip under the photo. A single photo never has one. */
  thumbnails?: boolean;
}>();

const attrs = useAttrs();
const itemIds = computed(() => items.map((item) => item.id));

provide(
  GalleryItemsKey,
  computed(() => items),
);
</script>

<template>
  <OmbraRoot v-bind="{ ...attrs, class: undefined }" :item-ids="itemIds">
    <div data-slot="ombra-root" :class="cn('text-foreground', normalizeClass(attrs.class))">
      <slot><OmbraGalleryGrid /></slot>
      <OmbraGalleryViewer :items="items" :thumbnails="thumbnails" />
    </div>
  </OmbraRoot>
</template>
