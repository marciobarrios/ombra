<!--
Goes to the next item. Disabled on the last. Give it visible text or an `aria-label` in the
reader's language.
-->
<script setup lang="ts">
import { activeIndex } from "@useombra/core/gallery-state";
import { computed } from "vue";

import OmbraAction from "./ombra-action.vue";
import { useOmbraRoot } from "./ombra-context";

const context = useOmbraRoot();
const index = computed(() => activeIndex(context.gallery));
</script>

<template>
  <OmbraAction
    slot-name="ombra-next"
    :off="index < 0 || index >= context.gallery.itemIds.length - 1"
    @press="context.step(1)"
  >
    <slot />
  </OmbraAction>
</template>
