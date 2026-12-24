<!--
The active item's position. Without a slot it shows `1 / 12`. The default slot formats the text from
the position and count.
-->
<script setup lang="ts">
import { activeIndex } from "@useombra/core/gallery-state";
import { computed } from "vue";
import type { VNode } from "vue";

import { useOmbraRoot } from "./ombra-context";

type CounterState = {
  activeId: string | null;
  /** Zero-based position of the active item, or -1 when there is none. */
  index: number;
  /** One-based position of the active item, or 0 when there is none. */
  position: number;
  count: number;
};

defineSlots<{ default?: (props: CounterState) => VNode[] }>();

const context = useOmbraRoot();

const counter = computed((): CounterState => {
  const index = activeIndex(context.gallery);
  const { activeId, itemIds } = context.gallery;

  return { activeId, index, position: index + 1, count: itemIds.length };
});
</script>

<template>
  <span data-slot="ombra-counter" :data-position="counter.position" :data-count="counter.count"
    ><slot v-bind="counter">{{ counter.position }} / {{ counter.count }}</slot></span
  >
</template>
