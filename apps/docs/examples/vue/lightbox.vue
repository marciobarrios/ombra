<script setup lang="ts">
import OmbraBackdrop from "@/components/ombra/ombra-backdrop.vue";
import OmbraClose from "@/components/ombra/ombra-close.vue";
import OmbraContent from "@/components/ombra/ombra-content.vue";
import OmbraMedia from "@/components/ombra/ombra-media.vue";
import OmbraPortal from "@/components/ombra/ombra-portal.vue";
import OmbraRoot from "@/components/ombra/ombra-root.vue";
import OmbraSlide from "@/components/ombra/ombra-slide.vue";
import OmbraSlides from "@/components/ombra/ombra-slides.vue";
import OmbraTrigger from "@/components/ombra/ombra-trigger.vue";
import OmbraZoom from "@/components/ombra/ombra-zoom.vue";

import { photos } from "./photos";
</script>

<template>
  <OmbraRoot :item-ids="photos.map((photo) => photo.id)">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <OmbraTrigger
        v-for="photo in photos"
        :key="photo.id"
        :item-id="photo.id"
        class="block aspect-square overflow-hidden rounded-md"
      >
        <img
          :src="photo.thumbSrc"
          :alt="photo.alt"
          :width="photo.width"
          :height="photo.height"
          class="size-full object-cover"
        />
      </OmbraTrigger>
    </div>

    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Photos">
        <header class="flex justify-end p-3">
          <OmbraClose aria-label="Close">×</OmbraClose>
        </header>
        <div class="min-h-0 flex-1 pb-3">
          <!-- The slot runs only for the slides near view, so a large gallery stays light. -->
          <OmbraSlides v-slot="{ index }">
            <OmbraSlide
              v-if="photos[index]"
              :item-id="photos[index].id"
              :aria-label="photos[index].alt"
            >
              <OmbraZoom>
                <OmbraMedia :width="photos[index].width" :height="photos[index].height">
                  <img
                    :src="photos[index].src"
                    alt=""
                    :width="photos[index].width"
                    :height="photos[index].height"
                    draggable="false"
                    class="rounded-[6px]"
                  />
                </OmbraMedia>
              </OmbraZoom>
            </OmbraSlide>
          </OmbraSlides>
        </div>
      </OmbraContent>
    </OmbraPortal>
  </OmbraRoot>
</template>
