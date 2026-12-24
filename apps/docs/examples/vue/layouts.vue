<script setup lang="ts">
import OmbraAlbum from "@/components/ombra/ombra-album.vue";
import OmbraBento from "@/components/ombra/ombra-bento.vue";
import OmbraGallery from "@/components/ombra/ombra-gallery.vue";
import OmbraMosaic from "@/components/ombra/ombra-mosaic.vue";

import { photos } from "./photos";
</script>

<template>
  <OmbraGallery :items="photos"><OmbraBento class="max-w-2xl" /></OmbraGallery>

  <OmbraGallery :items="photos"><OmbraMosaic class="[--ombra-row-height:10rem]" /></OmbraGallery>

  <OmbraAlbum title="Summer trip" :photos="photos" />
</template>
