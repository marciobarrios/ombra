<!--
The button that opens its item. The morph flies from the first image inside it.
-->
<script setup lang="ts">
import { DialogTrigger } from "@ui-sdk/vue/dialog";
import { watch } from "vue";

import { registration, useOmbraRoot } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The item this trigger opens: its stable ID, not its position. */
  itemId: string;
}>();

const { root } = useOmbraRoot();

const trigger = registration((element) => root.registerTrigger({ itemId: props.itemId, element }));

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
