<script setup lang="ts">
import { useOmbraRoot } from "@ombra/vue/ombra-context";
import OmbraTitle from "@ombra/vue/ombra-title.vue";
import { computed } from "vue";

import { photos } from "../photos";

const context = useOmbraRoot();
const photo = computed(() => photos.find(({ id }) => id === context.gallery.activeId));
</script>

<template>
  <OmbraTitle class="sr-only">{{ photo?.alt }}</OmbraTitle>
</template>
