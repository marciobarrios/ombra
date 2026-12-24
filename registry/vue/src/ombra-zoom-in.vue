<!--
Zooms the active photo in one step. Disabled while the active slide has no `OmbraZoom`. Give it
visible text or an `aria-label` in the reader's language.
-->
<script setup lang="ts">
import OmbraAction from "./ombra-action.vue";
import { useOmbraViewer } from "./ombra-context";

const context = useOmbraViewer();
</script>

<template>
  <OmbraAction
    slot-name="ombra-zoom-in"
    :off="!context.zoomable"
    @press="context.viewer.zoom.zoomIn()"
  >
    <slot />
  </OmbraAction>
</template>
