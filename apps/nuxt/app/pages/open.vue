<!--
A gallery that starts open. The server renders its triggers, and the viewer opens once it hydrates.
-->
<script setup lang="ts">
import OmbraGallery from "@ombra/vue/ombra-gallery.vue";

import { photos } from "../../../docs/app/spike/photos";
</script>

<template>
  <OmbraGallery :items="photos" default-open default-active-id="forest" />
</template>
