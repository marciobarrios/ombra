<!--
The button behind the viewer's controls. The caller's `click` handler runs first, and
`preventDefault()` in it cancels the control's own action.
-->
<script setup lang="ts">
import { keepFocusInDialog } from "@useombra/core/focus-return";
import { cn } from "cn";
import { computed, normalizeClass, useAttrs } from "vue";

import { ACTION_CLASSES } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** The control's `data-slot`. */
    slotName: string;
    /** The control has nothing to do. The caller's `disabled` turns it off too. */
    off?: boolean;
    disabled?: boolean;
    /** Default classes, before the caller's. */
    classes?: string;
  }>(),
  { classes: ACTION_CLASSES },
);

const emit = defineEmits<{ press: [] }>();

const attrs = useAttrs();
const inactive = computed(() => props.off || props.disabled);

// Vue runs the caller's own handlers before these two.
function click(event: MouseEvent) {
  if (!event.defaultPrevented) emit("press");
}

function blur(event: FocusEvent) {
  if (event.currentTarget instanceof HTMLButtonElement) {
    keepFocusInDialog(event.currentTarget, event.relatedTarget);
  }
}
</script>

<template>
  <button
    type="button"
    v-bind="{ ...attrs, class: undefined }"
    :data-slot="slotName"
    :data-disabled="inactive ? '' : undefined"
    :disabled="inactive"
    :class="cn(classes, normalizeClass(attrs.class))"
    @click="click"
    @blur="blur"
  >
    <slot />
  </button>
</template>
