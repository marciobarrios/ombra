<!--
The dialog's name. Add `sr-only` to name it without showing the text.
-->
<script setup lang="ts">
import { DialogTitle } from "@ui-sdk/vue/dialog";

defineOptions({ inheritAttrs: false });
</script>

<template>
  <DialogTitle v-bind="$attrs">
    <template #render="{ props: part }">
      <h2 v-bind="part" data-slot="ombra-title"><slot /></h2>
    </template>
  </DialogTitle>
</template>
