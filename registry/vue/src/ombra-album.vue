<!--
A second recipe from the same public parts as the gallery: one cover opens the whole album, the header
holds the title and every control, photos render through `<picture>`, and there is no thumbnail strip
and no zoom. Each of those is a markup choice in this file and `ombra-album-viewer.vue`. `class` goes
to the cover, and `OmbraRoot`'s other props and events to the root.
-->
<script setup lang="ts">
import { cn } from "cn";
import { computed, normalizeClass, useAttrs } from "vue";

import OmbraAlbumPicture from "./ombra-album-picture.vue";
import type { OmbraAlbumPhoto } from "./ombra-album-picture.vue";
import OmbraAlbumViewer from "./ombra-album-viewer.vue";
import OmbraRoot from "./ombra-root.vue";
import OmbraTrigger from "./ombra-trigger.vue";

defineOptions({ inheritAttrs: false });

const { photos } = defineProps<{
  /** The album's name: the cover's label and the viewer's visible title. */
  title: string;
  /** The first photo is the cover. */
  photos: readonly OmbraAlbumPhoto[];
}>();

const attrs = useAttrs();
const cover = computed(() => photos[0]);
const itemIds = computed(() => photos.map((photo) => photo.id));
</script>

<template>
  <OmbraRoot v-if="cover" v-bind="{ ...attrs, class: undefined }" :item-ids="itemIds">
    <OmbraTrigger
      :item-id="cover.id"
      :class="
        cn(
          'relative block w-full overflow-hidden rounded-[6px] text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground',
          normalizeClass(attrs.class),
        )
      "
    >
      <!-- Without a height from `class`, the image's width and height give the cover its ratio,
      before it loads too. -->
      <OmbraAlbumPicture
        :photo="cover"
        sizes="(min-width: 768px) 40vw, 100vw"
        class="h-full w-full object-cover"
      />
      <!-- The cover is named by this text, so speech input can say what it shows. -->
      <span
        class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/60 to-transparent p-3 pt-10 text-white"
      >
        <span class="text-base font-medium">{{ title }}</span>
        <span class="font-mono text-xs">{{ photos.length }} photos</span>
      </span>
    </OmbraTrigger>
    <OmbraAlbumViewer :title="title" :photos="photos" />
  </OmbraRoot>
</template>
