<!--
The active photo's caption. It is the dialog's description, and one line tall, so a longer caption is
cut instead of pushing the photo or the controls.
-->
<script setup lang="ts">
import { DialogDescription } from "@ui-sdk/vue/dialog";
import { cn } from "cn";
import { normalizeClass, useAttrs } from "vue";

defineOptions({ inheritAttrs: false });

const { described = true } = defineProps<{
  /**
   * Whether this caption describes the dialog. A second visible copy, such as one in each slide,
   * passes false: a dialog has one description.
   */
  described?: boolean;
}>();

const attrs = useAttrs();

// Overflow stays hidden: Safari requires a scrollable caption to be keyboard-focusable.
const classes = () =>
  cn(
    "box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80",
    normalizeClass(attrs.class),
  );
</script>

<template>
  <DialogDescription v-if="described" v-bind="{ ...attrs, class: undefined }">
    <template #render="{ props: part }">
      <div v-bind="part" data-slot="ombra-caption" :class="classes()"><slot /></div>
    </template>
  </DialogDescription>
  <div v-else v-bind="{ ...attrs, class: undefined }" data-slot="ombra-caption" :class="classes()">
    <slot />
  </div>
</template>
