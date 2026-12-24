<!--
Zooms the active photo out one step. Disabled while it rests at its fitted size. Give it visible text
or an `aria-label` in the reader's language.
-->
<script setup lang="ts">
import OmbraAction from "./ombra-action.vue";
import { useOmbraViewer } from "./ombra-context";

const context = useOmbraViewer();
</script>

<template>
  <OmbraAction
    slot-name="ombra-zoom-out"
    :off="!context.zoomable || !context.zoomed"
    @press="context.viewer.zoom.zoomOut()"
  >
    <slot />
  </OmbraAction>
</template>
