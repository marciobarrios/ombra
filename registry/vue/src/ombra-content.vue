<!--
The dialog, as large as the viewport. It publishes `--ombra-pull` and `--ombra-zoom` for the styles
of what it holds.
-->
<script setup lang="ts">
import { DialogContent } from "@ui-sdk/vue/dialog";
import { cn } from "cn";
import { normalizeClass, useAttrs } from "vue";

import { SURFACE_CLASSES, registration, useOmbraViewer } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const { dataSlot = "ombra-content" } = defineProps<{
  /** The part's name, for a recipe that names the viewer itself. */
  dataSlot?: string;
}>();

const attrs = useAttrs();
const context = useOmbraViewer();
const { viewer } = context;
let element: HTMLElement | null = null;

const content = registration((node) => {
  element = node;
  viewer.mountPopup(node);

  return () => {
    element = null;
    viewer.mountPopup(null);
  };
});

const initialFocus = () =>
  element?.querySelector<HTMLElement>("[data-slot=ombra-close]") ?? element;

// After the consumer's own handler, which Vue runs first: preventing a key replaces the shortcut.
function keydown(event: KeyboardEvent) {
  if (event.currentTarget instanceof Element) viewer.keydown(event, event.currentTarget);
}
</script>

<!-- `inline`, because the photo in flight is a child of the body: it would pass under a dialog in
the browser's top layer. The core returns focus, with a ring only after a keyboard close. -->
<template>
  <DialogContent
    v-bind="{ ...attrs, class: undefined }"
    inline
    :initial-focus="initialFocus"
    final-focus="none"
    @keydown="keydown"
  >
    <template #render="{ props: part }">
      <div
        v-bind="{ ...part, ...context.attributes }"
        :ref="content.bind"
        :data-slot="dataSlot"
        :class="
          cn(
            SURFACE_CLASSES,
            'm-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-transparent p-0 text-(--ombra-ink) outline-none [--ombra-zoom:1]',
            normalizeClass(attrs.class),
          )
        "
      >
        <slot />
      </div>
    </template>
  </DialogContent>
</template>
