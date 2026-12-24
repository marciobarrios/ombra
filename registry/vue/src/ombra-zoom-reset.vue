<!--
Returns the active photo to its fitted size. Disabled while it rests there. Give it visible text or an
`aria-label` in the reader's language.
-->
<script setup lang="ts">
import OmbraAction from "./ombra-action.vue";
import { useOmbraViewer } from "./ombra-context";

const context = useOmbraViewer();
</script>

<template>
  <OmbraAction
    slot-name="ombra-zoom-reset"
    :off="!context.zoomable || !context.zoomed"
    @press="context.viewer.zoom.home()"
  >
    <slot />
  </OmbraAction>
</template>
