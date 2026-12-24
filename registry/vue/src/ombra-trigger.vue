<!--
The button that opens its item. The morph flies from the first image inside it, or from `mediaRef`.
-->
<script setup lang="ts">
import { DialogTrigger } from "@ui-sdk/vue/dialog";
import { watch } from "vue";

import { registration, useOmbraRoot } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The item this trigger opens: its stable ID, not its position. */
  itemId: string;
  /** The thumbnail to fly from, for markup such as a poster that shares a box with its badge. */
  mediaRef?: HTMLElement | null;
  /**
   * The key the press carries to the viewer, such as the ID of the message the photo belongs
   * to. The root builds its collection from it. Without one, the current collection stays.
   */
  payload?: string;
}>();

const { root } = useOmbraRoot();

const trigger = registration((element) =>
  root.registerTrigger({
    itemId: props.itemId,
    element,
    media: () => props.mediaRef ?? null,
    payload: () => props.payload,
  }),
);

watch(() => props.itemId, trigger.again, { flush: "post" });
</script>

<template>
  <DialogTrigger v-bind="$attrs">
    <template #render="{ props: part }">
      <button v-bind="part" :ref="trigger.bind" data-slot="ombra-trigger">
        <slot />
      </button>
    </template>
  </DialogTrigger>
</template>
