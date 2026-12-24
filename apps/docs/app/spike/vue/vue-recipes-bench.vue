<!--
The `/spike/recipes` bench in Vue: the same recipes, items and test IDs.
-->
<script setup lang="ts">
import OmbraAlbum from "@ombra/vue/ombra-album.vue";
import OmbraBento from "@ombra/vue/ombra-bento.vue";
import OmbraGallery from "@ombra/vue/ombra-gallery.vue";
import OmbraMosaic from "@ombra/vue/ombra-mosaic.vue";

import { MOSAIC_MAX, album, recipeItems } from "../recipes/recipe-items";
import VueSquareGrid from "./vue-square-grid.vue";
</script>

<template>
  <div class="grid gap-12">
    <section data-testid="masonry">
      <OmbraGallery :items="recipeItems.masonry" />
    </section>
    <section data-testid="squares">
      <OmbraGallery :items="recipeItems.squares"><VueSquareGrid /></OmbraGallery>
    </section>
    <section data-testid="bento">
      <OmbraGallery :items="recipeItems.bento"><OmbraBento /></OmbraGallery>
    </section>
    <section data-testid="mosaic">
      <OmbraGallery :items="recipeItems.mosaic"><OmbraMosaic :max="MOSAIC_MAX" /></OmbraGallery>
    </section>
    <section data-testid="album" class="max-w-xl">
      <OmbraAlbum title="Coast and city" :photos="album" />
    </section>
  </div>
</template>
