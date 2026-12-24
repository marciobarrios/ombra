<!--
Closes the viewer. Give it visible text or an `aria-label` in the reader's language.
-->
<script setup lang="ts">
import { DialogClose } from "@ui-sdk/vue/dialog";
import { cn } from "cn";
import { normalizeClass, useAttrs } from "vue";

import { ACTION_CLASSES } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
</script>

<template>
  <DialogClose v-bind="{ ...attrs, class: undefined }">
    <template #render="{ props: part }">
      <button
        v-bind="part"
        data-slot="ombra-close"
        :class="cn(ACTION_CLASSES, normalizeClass(attrs.class))"
      >
        <slot />
      </button>
    </template>
  </DialogClose>
</template>
