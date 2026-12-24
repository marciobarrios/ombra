<script setup lang="ts">
import OmbraMedia from "@ombra/vue/ombra-media.vue";

import type { SpikePhoto } from "../photos";

defineProps<{ item: SpikePhoto; sizes: string }>();
</script>

<template>
  <OmbraMedia
    :width="item.width"
    :height="item.height"
    class="rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
  >
    <img
      :sizes="sizes"
      :srcset="item.srcSet"
      :src="item.src"
      alt=""
      :width="item.width"
      :height="item.height"
      draggable="false"
      class="rounded-[inherit]"
    />
  </OmbraMedia>
</template>
