<!--
One item's snap box. It keeps its size while a photo is pulled, so the track never snaps under a
gesture. Never transform it: browsers take snap positions from the transformed box.
-->
<script setup lang="ts">
import { cn } from "cn";
import { computed, normalizeClass, provide, useAttrs, watch } from "vue";

import { SlideKey, registration, useOmbraRoot, useOmbraTrack } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** The item this slide shows: the trigger's `itemId`, not a position. */
  itemId: string;
}>();

const attrs = useAttrs();
const { root } = useOmbraRoot();
const track = useOmbraTrack();
const active = computed(() => track.active(props.itemId));

provide(SlideKey, () => props.itemId);

const slide = registration((element) => root.registerSlide({ itemId: props.itemId, element }));

watch(() => props.itemId, slide.again, { flush: "post" });
</script>

<!-- Peeking neighbours stay on screen. Only the active slide is exposed. -->
<template>
  <div
    role="group"
    aria-roledescription="slide"
    v-bind="{ ...attrs, class: undefined }"
    :ref="slide.bind"
    data-slot="ombra-slide"
    :data-active="active ? 'true' : 'false'"
    :aria-hidden="active ? undefined : 'true'"
    :class="
      cn(
        'flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1 transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0',
        normalizeClass(attrs.class),
      )
    "
  >
    <slot v-if="track.mounted(itemId)" />
  </div>
</template>
