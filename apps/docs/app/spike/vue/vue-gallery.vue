<script setup lang="ts">
import OmbraRoot from "@ombra/vue/ombra-root.vue";
import OmbraTrigger from "@ombra/vue/ombra-trigger.vue";
import { computed } from "vue";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { GalleryRecipe } from "../vanilla/recipe";
import VueViewer from "./vue-viewer.vue";

const props = defineProps<{ recipe: GalleryRecipe }>();

const items = computed(() => props.recipe.items);
const masonry = computed(() => props.recipe.layout === "masonry");

const tiles = computed(() =>
  masonry.value ? masonryClasses(items.value.map((item) => frameRatio(item.frame))) : [],
);

const itemIds = computed(() => items.value.map((item) => item.id));
</script>

<!-- The root's other props and events fall through to it. -->
<template>
  <OmbraRoot :item-ids="itemIds">
    <div data-slot="ombra-root" class="text-foreground">
      <div
        data-slot="ombra-gallery-grid"
        :class="masonry ? MASONRY_GRID : 'grid grid-cols-4 gap-3'"
      >
        <OmbraTrigger
          v-for="(item, index) in items"
          :key="item.id"
          :item-id="item.id"
          :aria-label="item.video ? `Play video: ${item.alt}` : undefined"
          :class="[
            'block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
            tiles[index] ?? 'aspect-square',
          ]"
        >
          <img
            :sizes="masonry ? '(min-width: 768px) 33vw, 50vw' : '25vw'"
            :srcset="item.srcSet"
            :src="item.thumbSrc"
            :alt="item.alt"
            :width="item.width"
            :height="item.height"
            class="h-full w-full rounded-[inherit] object-cover"
          />
        </OmbraTrigger>
      </div>
      <VueViewer :recipe="recipe" />
    </div>
  </OmbraRoot>
</template>
