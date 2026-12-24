<script setup lang="ts">
import OmbraRoot from "@ombra/vue/ombra-root.vue";
import OmbraTrigger from "@ombra/vue/ombra-trigger.vue";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import { computed } from "vue";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { SpikePhoto } from "../photos";
import VueViewer from "./vue-viewer.vue";

const props = defineProps<{
  items: readonly SpikePhoto[];
  morph: MorphEngine;
  morphFallback: OmbraMorphFallback;
  slow: boolean;
}>();

const tiles = computed(() => masonryClasses(props.items.map((item) => frameRatio(item.frame))));
const itemIds = computed(() => props.items.map((item) => item.id));
</script>

<template>
  <OmbraRoot :item-ids="itemIds" :morph="morph" :morph-fallback="morphFallback" :slow="slow">
    <div data-slot="ombra-root" class="text-foreground">
      <div data-slot="ombra-gallery-grid" :class="MASONRY_GRID">
        <OmbraTrigger
          v-for="(item, index) in items"
          :key="item.id"
          :item-id="item.id"
          :class="[
            'block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
            tiles[index],
          ]"
        >
          <img
            sizes="(min-width: 768px) 33vw, 50vw"
            :srcset="item.srcSet"
            :src="item.thumbSrc"
            :alt="item.alt"
            :width="item.width"
            :height="item.height"
            class="h-full w-full rounded-[inherit] object-cover"
          />
        </OmbraTrigger>
      </div>
      <VueViewer :items="items" />
    </div>
  </OmbraRoot>
</template>
