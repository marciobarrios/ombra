<!--
A region of controls a tap on the photo hides, and a second tap shows. While it is hidden it stays in
the tab order: focus inside it shows it again. Ombra's CSS fades it without changing its box.
-->
<script setup lang="ts">
defineOptions({ inheritAttrs: false });
</script>

<template>
  <div v-bind="$attrs" data-slot="ombra-chrome"><slot /></div>
</template>
