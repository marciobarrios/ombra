<!--
The full-size media a morph lands on. It takes the largest box of its ratio that fits the slide.
Without `width` and `height`, it uses the thumbnail's size, then the image's own once it loads.
-->
<script setup lang="ts">
import { imageIn } from "@useombra/core/geometry";
import {
  initialMediaState,
  mediaReducer,
  mediaSize,
  watchImage,
} from "@useombra/core/media-status";
import type { MediaAction } from "@useombra/core/media-status";
import { cn } from "cn";
import { computed, normalizeClass, shallowRef, useAttrs, watch } from "vue";

import { useEffects } from "./effects";
import { registration, useOmbraRoot, useOmbraSlide } from "./ombra-context";
import type { RefNode } from "./ombra-context";
import { vStyleVar } from "./style-var";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** Intrinsic width. With `height`, it reserves the box before the image loads. */
  width?: number | undefined;
  /** Intrinsic height. */
  height?: number | undefined;
}>();

const attrs = useAttrs();
const { root } = useOmbraRoot();
const slide = useOmbraSlide();
const effect = useEffects();

const media = shallowRef(initialMediaState);

const measuring = computed(() => props.width === undefined || props.height === undefined);

const size = computed(() => mediaSize(props.width, props.height, media.value));

const ratio = computed(() =>
  size.value && size.value.width && size.value.height ? size.value.width / size.value.height : 1,
);

const send = (action: MediaAction) => {
  media.value = mediaReducer(media.value, action);
};

// A morph needs the size, so media still measuring itself is not a landing yet.
const landing = registration((element) => {
  const current = size.value;

  if (current === null) return undefined;

  return root.registerMedia({
    itemId: slide(),
    element,
    width: current.width,
    height: current.height,
  });
});

watch(() => [size.value?.width, size.value?.height, slide()], landing.again, { flush: "post" });

// Follows the image as it loads, from the element's first render on.
const image = registration((element) => watchImage(element, send));

function bind(node: RefNode) {
  landing.bind(node);
  image.bind(node);
}

effect(
  () => [measuring.value, slide()],
  () => {
    if (!measuring.value) return;

    const thumbnail = imageIn(root.triggerFor(slide())?.media ?? null);

    if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
      send({
        type: "thumbnail-measured",
        width: thumbnail.naturalWidth,
        height: thumbnail.naturalHeight,
      });
    }
  },
);
</script>

<template>
  <div
    v-bind="{ ...attrs, class: undefined }"
    :ref="bind"
    v-style-var="['--ombra-media-ratio', `${ratio}`]"
    data-slot="ombra-media"
    :data-status="media.status"
    :class="
      cn(
        'relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain',
        size === null && media.status !== 'error' && 'opacity-0',
        measuring && 'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        normalizeClass(attrs.class),
      )
    "
  >
    <slot />
  </div>
</template>
