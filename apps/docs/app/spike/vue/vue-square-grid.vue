<script setup lang="ts">
import { useOmbraGalleryItems } from "@ombra/vue/ombra-context";
import OmbraGalleryTile from "@ombra/vue/ombra-gallery-tile.vue";

const items = useOmbraGalleryItems();
</script>

<template>
  <div class="grid grid-cols-3 gap-1 sm:grid-cols-4">
    <OmbraGalleryTile
      v-for="item in items"
      :key="item.id"
      :item="item"
      sizes="(min-width: 640px) 25vw, 33vw"
      class="aspect-square"
    />
  </div>
</template>
