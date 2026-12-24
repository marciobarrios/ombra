<script setup lang="ts">
import OmbraMedia from "@ombra/vue/ombra-media.vue";
import OmbraVideo from "@ombra/vue/ombra-video.vue";

import type { SpikePhoto } from "../photos";

defineProps<{
  item: SpikePhoto;
  active: boolean;
  /** Shows the full-size file, not the thumbnail. */
  full: boolean;
  sizes: string;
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
      :sizes="sizes"
      :srcset="full ? item.srcSet : undefined"
      :src="full ? item.src : item.thumbSrc"
      :alt="active ? item.alt : ''"
      :fetchpriority="active ? 'high' : 'low'"
      :width="item.width"
      :height="item.height"
      draggable="false"
      class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
    />
    <span
      data-slot="ombra-media-fallback"
      class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
    >
      This photo could not load.
    </span>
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
