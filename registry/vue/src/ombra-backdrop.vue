<!--
The viewer's surface, behind its content.
-->
<script setup lang="ts">
import { DialogBackdrop } from "@ui-sdk/vue/dialog";
import { cn } from "cn";
import { normalizeClass, useAttrs } from "vue";

import { SURFACE_CLASSES, registration, useOmbraViewer } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const context = useOmbraViewer();
const { driver } = context.viewer;

const backdrop = registration((node) => {
  driver.mount("backdrop", node);

  return () => {
    driver.mount("backdrop", null);
  };
});
</script>

<template>
  <DialogBackdrop v-bind="{ ...attrs, class: undefined }">
    <template #render="{ props: part }">
      <div
        v-bind="part"
        :ref="backdrop.bind"
        data-slot="ombra-backdrop"
        :data-phase="context.attributes['data-phase']"
        :class="cn(SURFACE_CLASSES, 'bg-(--ombra-surface)', normalizeClass(attrs.class))"
      ></div>
    </template>
  </DialogBackdrop>
</template>
