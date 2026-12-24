<!--
An album photo with its alternative sources. `<picture>` lays out as its image, which takes the class.
-->
<script lang="ts">
/** The album recipe's own photo shape. The root needs only the IDs. */
export type OmbraAlbumPhoto = {
  id: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  /** The fallback source. */
  src: string;
  /** Sources the browser may prefer, such as a modern format, offered through `<source>`. */
  sources?: readonly { srcSet: string; type: string }[];
};
</script>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{ photo: OmbraAlbumPhoto; sizes: string }>();
</script>

<template>
  <picture class="contents">
    <source
      v-for="source in photo.sources"
      :key="source.type"
      :type="source.type"
      :sizes="sizes"
      :srcset="source.srcSet"
    />
    <img
      v-bind="$attrs"
      :src="photo.src"
      alt=""
      :width="photo.width"
      :height="photo.height"
      draggable="false"
    />
  </picture>
</template>
