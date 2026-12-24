<script setup lang="ts">
import OmbraBackdrop from "@ombra/vue/ombra-backdrop.vue";
import OmbraContent from "@ombra/vue/ombra-content.vue";
import OmbraCounter from "@ombra/vue/ombra-counter.vue";
import OmbraMedia from "@ombra/vue/ombra-media.vue";
import OmbraPortal from "@ombra/vue/ombra-portal.vue";
import OmbraRoot from "@ombra/vue/ombra-root.vue";
import OmbraSlide from "@ombra/vue/ombra-slide.vue";
import OmbraSlides from "@ombra/vue/ombra-slides.vue";
import OmbraTrigger from "@ombra/vue/ombra-trigger.vue";

import { photos } from "../photos";
import VuePayloadTitle from "./vue-payload-title.vue";

const messages = [
  { id: "m1", photos: photos.slice(0, 2) },
  { id: "m2", photos: photos.slice(2, 5) },
];

const byId = new Map(photos.map((photo) => [photo.id, photo]));

const itemIds = (messageId: string | null) =>
  (messages.find((message) => message.id === messageId)?.photos ?? []).map((photo) => photo.id);

const asked = (itemId: string) => {
  (window.ombraActiveAsks ??= []).push(itemId);
};
</script>

<!-- One root for a feed of messages, each its own gallery. -->
<template>
  <OmbraRoot :item-ids="itemIds" morph="fade" @update:active-id="asked">
    <ol class="grid gap-2">
      <li v-for="message in messages" :key="message.id" class="flex gap-2">
        <OmbraTrigger
          v-for="photo in message.photos"
          :key="photo.id"
          :item-id="photo.id"
          :payload="message.id"
          class="block size-20 overflow-hidden rounded-md"
        >
          <img
            :src="photo.thumbSrc"
            :alt="photo.alt"
            :width="photo.width"
            :height="photo.height"
            class="size-full object-cover"
          />
        </OmbraTrigger>
      </li>
    </ol>
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <VuePayloadTitle />
        <OmbraCounter class="p-3 font-mono text-xs" />
        <div class="min-h-0 flex-1">
          <OmbraSlides v-slot="{ itemId }">
            <OmbraSlide :item-id="itemId">
              <OmbraMedia :width="byId.get(itemId)?.width" :height="byId.get(itemId)?.height">
                <img
                  :src="byId.get(itemId)?.src"
                  :alt="byId.get(itemId)?.alt"
                  :width="byId.get(itemId)?.width"
                  :height="byId.get(itemId)?.height"
                  draggable="false"
                />
              </OmbraMedia>
            </OmbraSlide>
          </OmbraSlides>
        </div>
      </OmbraContent>
    </OmbraPortal>
  </OmbraRoot>
</template>
