<!--
The `/spike/zoom` bench in Vue: a viewer composed from the parts, with its own labels.
-->
<script setup lang="ts">
import OmbraBackdrop from "@ombra/vue/ombra-backdrop.vue";
import OmbraClose from "@ombra/vue/ombra-close.vue";
import OmbraContent from "@ombra/vue/ombra-content.vue";
import OmbraMedia from "@ombra/vue/ombra-media.vue";
import OmbraPortal from "@ombra/vue/ombra-portal.vue";
import OmbraRoot from "@ombra/vue/ombra-root.vue";
import OmbraSlide from "@ombra/vue/ombra-slide.vue";
import OmbraSlides from "@ombra/vue/ombra-slides.vue";
import OmbraTrigger from "@ombra/vue/ombra-trigger.vue";
import OmbraZoomIn from "@ombra/vue/ombra-zoom-in.vue";
import OmbraZoomOut from "@ombra/vue/ombra-zoom-out.vue";
import OmbraZoomReset from "@ombra/vue/ombra-zoom-reset.vue";
import OmbraZoom from "@ombra/vue/ombra-zoom.vue";
import { computed } from "vue";

import type { GalleryRecipe } from "../vanilla/recipe";
import VuePayloadTitle from "./vue-payload-title.vue";
import VueZoomMedia from "./vue-zoom-media.vue";

const { recipe } = defineProps<{ recipe: GalleryRecipe }>();

const itemIds = computed(() => recipe.items.map((item) => item.id));
</script>

<template>
  <OmbraRoot :item-ids="itemIds">
    <div class="grid grid-cols-4 gap-3">
      <OmbraTrigger
        v-for="item in recipe.items"
        :key="item.id"
        :item-id="item.id"
        class="block aspect-square overflow-hidden rounded-[6px]"
      >
        <img
          :src="item.thumbSrc"
          :alt="item.alt"
          :width="item.width"
          :height="item.height"
          class="h-full w-full object-cover"
        />
      </OmbraTrigger>
    </div>
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <VuePayloadTitle />
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <header class="flex items-center justify-between gap-2 p-3">
            <OmbraClose :aria-label="recipe.labels.close">×</OmbraClose>
            <div class="flex gap-1">
              <OmbraZoomOut :aria-label="recipe.labels.zoomOut">−</OmbraZoomOut>
              <OmbraZoomReset :aria-label="recipe.labels.zoomReset">1</OmbraZoomReset>
              <OmbraZoomIn :aria-label="recipe.labels.zoomIn">+</OmbraZoomIn>
            </div>
          </header>
          <div class="min-h-0 flex-1">
            <OmbraSlides v-slot="{ index, itemId }">
              <OmbraSlide
                v-if="recipe.items[index]"
                :item-id="itemId"
                :aria-label="recipe.items[index].alt"
              >
                <OmbraZoom v-if="recipe.zooms(index)">
                  <VueZoomMedia :item="recipe.items[index]" :sizes="recipe.sizes" />
                </OmbraZoom>
                <VueZoomMedia v-else :item="recipe.items[index]" :sizes="recipe.sizes" />
              </OmbraSlide>
            </OmbraSlides>
          </div>
        </div>
      </OmbraContent>
    </OmbraPortal>
  </OmbraRoot>
</template>
