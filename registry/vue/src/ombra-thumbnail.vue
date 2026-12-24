<!--
Goes to its item, and carries `data-active` and `aria-current` while that item is active. In a strip,
only the thumbnails near view mount their content, unless it may be their name: give each an
`aria-label` in the reader's language.
-->
<script setup lang="ts">
import { computed, inject, shallowRef, useAttrs } from "vue";

import OmbraAction from "./ombra-action.vue";
import { StripKey, registration, useOmbraRoot } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The item this thumbnail goes to: the trigger's `itemId`. */
  itemId: string;
  ariaLabel?: string | undefined;
  ariaLabelledby?: string | undefined;
}>();

const attrs = useAttrs();
const context = useOmbraRoot();
const watchStrip = inject(StripKey, null);
const active = computed(() => context.gallery.activeId === props.itemId);
const near = shallowRef(false);

const mounted = computed(
  () =>
    !watchStrip ||
    near.value ||
    active.value ||
    !props.ariaLabel?.trim() ||
    props.ariaLabelledby !== undefined,
);

const thumbnail = registration((element) =>
  watchStrip?.(element, (isNear) => {
    near.value = isNear;
  }),
);
</script>

<template>
  <OmbraAction
    :aria-current="active ? 'true' : undefined"
    :aria-label="ariaLabel"
    :aria-labelledby="ariaLabelledby"
    v-bind="attrs"
    :ref="thumbnail.bind"
    slot-name="ombra-thumbnail"
    :data-active="active ? 'true' : 'false'"
    classes="size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
    @press="context.goTo(itemId)"
  >
    <slot v-if="mounted" />
  </OmbraAction>
</template>
