<script setup lang="ts">
import { useOmbraRoot } from "@ombra/vue/ombra-context";
import type { RefNode } from "@ombra/vue/ombra-context";
import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";
import { onMounted, onUnmounted, shallowReactive, shallowRef, watch } from "vue";

import type { SpikePhoto } from "../photos";

const props = defineProps<{ items: readonly SpikePhoto[]; index: number }>();

const context = useOmbraRoot();

// Thumbnails near the strip's view. Only they and the active one hold an image.
const near = shallowReactive(new Set<string>());

const overflowing = shallowRef(false);
const ready = shallowRef(false);
const strip = shallowRef<HTMLElement | null>(null);
const row = shallowRef<HTMLElement | null>(null);

const controller = createThumbnailStrip((overflows) => {
  overflowing.value = overflows;
});

// One stop per watched button, by item.
const watching = new Map<string, { button: HTMLElement; stop: () => void }>();

function watchButton(itemId: string, node: RefNode) {
  const button = node instanceof HTMLElement ? node : null;
  const current = watching.get(itemId);

  if (current?.button === button) return;

  current?.stop();
  watching.delete(itemId);

  if (!button) return;

  const stop = controller.watch(button, (isNear) => {
    if (isNear) near.add(itemId);
    else near.delete(itemId);
  });

  watching.set(itemId, { button, stop });
}

// After the open's first frame, which does as little as it can (MAR-599).
onMounted(() => {
  let stop: (() => void) | undefined;

  const opening = setTimeout(() => {
    if (strip.value && row.value) stop = controller.bind(strip.value, row.value);
    ready.value = true;
  });

  onUnmounted(() => {
    clearTimeout(opening);
    stop?.();

    for (const { stop: unwatch } of watching.values()) unwatch();
  });
});

watch(
  () => [props.index, overflowing.value, ready.value, context.gallery.phase],
  () => {
    controller.centre(context.reduced ? "auto" : "smooth");
  },
  { flush: "post" },
);
</script>

<template>
  <nav
    ref="strip"
    data-slot="ombra-thumbnails"
    :data-overflowing="overflowing ? 'true' : 'false'"
    aria-label="Thumbnails"
    class="touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory [@media(max-height:30rem)]:hidden"
  >
    <div
      ref="row"
      data-slot="ombra-thumbnails-row"
      class="mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]"
    >
      <button
        v-for="(item, at) in items"
        :key="item.id"
        :ref="(node) => watchButton(item.id, node)"
        type="button"
        data-slot="ombra-thumbnail"
        :data-active="at === index ? 'true' : 'false'"
        :aria-current="at === index ? 'true' : undefined"
        :aria-label="item.alt"
        class="relative size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
        @click="context.goTo(item.id)"
      >
        <img
          v-if="at === index || near.has(item.id)"
          :src="item.thumbSrc"
          alt=""
          class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
        />
      </button>
    </div>
  </nav>
</template>
