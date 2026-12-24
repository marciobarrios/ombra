<!--
Makes its slide's media zoomable: pinch, double-tap, ctrl+wheel, trackpad pinch and the `+`, `-` and
`0` keys. The arrow keys pan while zoomed. A slide without it does not zoom. Wrap the `OmbraMedia`:
zooming scales this surface, never the media's resting box, so a morph still lands where it rests.
-->
<script setup lang="ts">
import { cn } from "cn";
import { normalizeClass, useAttrs, watch } from "vue";

import { registration, useOmbraRoot, useOmbraSlide } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /**
   * The largest scale, relative to the fitted media. Without it, zoom stops where the media
   * shows at its natural size, and media that already fits at that size does not zoom.
   */
  maxScale?: number;
}>();

const attrs = useAttrs();
const { root } = useOmbraRoot();
const slide = useOmbraSlide();

const surface = registration((element) =>
  root.registerZoom({ itemId: slide(), element, maxScale: props.maxScale }),
);

watch([slide, () => props.maxScale], surface.again, { flush: "post" });
</script>

<!-- `touch-manipulation` keeps Safari's native double-tap zoom off the photo. The track still owns
horizontal scrolling. -->
<template>
  <div
    v-bind="{ ...attrs, class: undefined }"
    :ref="surface.bind"
    data-slot="ombra-zoom"
    :class="
      cn(
        'flex h-full min-h-0 w-full min-w-0 touch-manipulation items-center justify-center',
        normalizeClass(attrs.class),
      )
    "
  >
    <slot />
  </div>
</template>
