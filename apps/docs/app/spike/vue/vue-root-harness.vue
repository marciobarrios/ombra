<!--
The `/spike/root` bench's galleries on the Vue root, with the same parent state and test IDs.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from "vue";

import type { HarnessAction, Section } from "../root/harness-actions";
import { harnessReducer, initialHarness, initialItems } from "../root/harness-state";
import { spikeRecipe } from "../vanilla/recipe";
import VueGallery from "./vue-gallery.vue";
import VuePayloadBench from "./vue-payload-bench.vue";

const harness = shallowRef(initialHarness);
const controlled = computed(() => harness.value.controlled);
const free = computed(() => harness.value.free);
const activeOnly = computed(() => harness.value.activeOnly);

const dispatch = (action: HarnessAction) => {
  harness.value = harnessReducer(harness.value, action);
};

const openAsked = (section: Section, open: boolean) => {
  dispatch({ type: "open-change-asked", section, open });
};

const activeAsked = (section: Section, itemId: string) => {
  dispatch({ type: "active-change-asked", section, itemId });
};

const answerLater = (itemId: string) => {
  window.setTimeout(() => {
    dispatch({ type: "parent-selected", section: "activeOnly", activeId: itemId });
  }, 200);
};

// The viewer is modal, so tests reach the parent through this rather than page buttons.
onMounted(() => {
  window.ombraHarness = { dispatch };
});

onUnmounted(() => {
  delete window.ombraHarness;
});
</script>

<template>
  <div class="grid gap-12">
    <section data-testid="controlled">
      <output
        data-testid="controlled-readout"
        :data-open="String(controlled.open)"
        :data-active="controlled.activeId ?? ''"
        :data-open-asks="JSON.stringify(controlled.openAsks)"
        :data-active-asks="JSON.stringify(controlled.activeAsks)"
      >
        Controlled: open {{ controlled.open }}, active {{ controlled.activeId ?? "none" }}
      </output>
      <VueGallery
        :recipe="spikeRecipe(controlled.items)"
        morph="fade"
        :open="controlled.open"
        :active-id="controlled.activeId"
        @update:open="(open: boolean) => openAsked('controlled', open)"
        @update:active-id="(itemId: string) => activeAsked('controlled', itemId)"
      />
    </section>

    <section data-testid="free">
      <output
        data-testid="free-readout"
        :data-open-asks="JSON.stringify(free.openAsks)"
        :data-active-asks="JSON.stringify(free.activeAsks)"
      >
        Uncontrolled: {{ free.items.length }} items
      </output>
      <VueGallery
        :recipe="spikeRecipe(free.items)"
        morph="fade"
        :default-active-id="initialItems[2]?.id"
        @update:open="(open: boolean) => openAsked('free', open)"
        @update:active-id="(itemId: string) => activeAsked('free', itemId)"
      />
    </section>

    <section data-testid="active-only">
      <output data-testid="active-only-readout" :data-active="activeOnly.activeId ?? ''">
        Controlled item, answered later: {{ activeOnly.activeId ?? "none" }}
      </output>
      <VueGallery
        :recipe="spikeRecipe(initialItems)"
        morph="fade"
        :active-id="activeOnly.activeId"
        @update:active-id="answerLater"
      />
    </section>

    <section data-testid="payload">
      <VuePayloadBench />
    </section>
  </div>
</template>
