<!--
Closes the viewer. Give it visible text or an `aria-label` in the reader's language.
-->
<script setup lang="ts">
import { DialogClose } from "@ui-sdk/vue/dialog";
import { cn } from "cn";
import { normalizeClass, useAttrs } from "vue";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
</script>

<template>
  <DialogClose v-bind="{ ...attrs, class: undefined }">
    <template #render="{ props: part }">
      <button
        v-bind="part"
        data-slot="ombra-close"
        :class="
          cn(
            'inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30',
            normalizeClass(attrs.class),
          )
        "
      >
        <slot />
      </button>
    </template>
  </DialogClose>
</template>
