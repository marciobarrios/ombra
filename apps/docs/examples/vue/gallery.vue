<script setup lang="ts">
import OmbraGallery from "@/components/ombra/ombra-gallery.vue";

import { photos } from "./photos";
</script>

<template>
  <OmbraGallery :items="photos" />
</template>
