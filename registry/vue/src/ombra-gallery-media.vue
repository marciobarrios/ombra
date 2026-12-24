<!--
One photo or video of `OmbraGallery`'s viewer. It shows the thumbnail until the full-size file has
decoded.
-->
<script setup lang="ts">
import type { OmbraGalleryItem } from "@useombra/core/types";

import OmbraMedia from "./ombra-media.vue";
import OmbraVideo from "./ombra-video.vue";

defineProps<{
  item: OmbraGalleryItem;
  active: boolean;
  /** The full-size file can paint. */
  decoded: boolean;
}>();
</script>

<template>
  <OmbraMedia
    :width="item.width"
    :height="item.height"
    class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
  >
    <img
      data-slot="ombra-image"
      :data-active="active ? 'true' : 'false'"
      sizes="100vw"
      :srcset="decoded ? item.srcSet : undefined"
      :src="decoded ? item.src : item.thumbSrc"
      :alt="active ? item.alt : ''"
      :fetchpriority="active ? 'high' : 'low'"
      :width="item.width"
      :height="item.height"
      draggable="false"
      class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
    />
    <!-- A failed photo keeps its box, and the viewer stays usable around it. -->
    <span
      data-slot="ombra-media-fallback"
      class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
    >
      This photo could not load.
    </span>
    <!-- A video plays over its poster, which is what the morph flies. -->
    <OmbraVideo v-if="item.video">
      <source
        v-for="source in item.video"
        :key="source.src"
        :src="source.src"
        :type="source.type"
      />
    </OmbraVideo>
  </OmbraMedia>
</template>
