<script setup lang="ts">
import OmbraBackdrop from "@ombra/vue/ombra-backdrop.vue";
import OmbraClose from "@ombra/vue/ombra-close.vue";
import OmbraContent from "@ombra/vue/ombra-content.vue";
import { useOmbraRoot } from "@ombra/vue/ombra-context";
import OmbraMedia from "@ombra/vue/ombra-media.vue";
import OmbraPortal from "@ombra/vue/ombra-portal.vue";
import OmbraSlide from "@ombra/vue/ombra-slide.vue";
import OmbraSlides from "@ombra/vue/ombra-slides.vue";
import OmbraTitle from "@ombra/vue/ombra-title.vue";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import { computed, shallowReactive, watch } from "vue";

import type { SpikePhoto } from "../photos";
import VueStrip from "./vue-strip.vue";

const props = defineProps<{ items: readonly SpikePhoto[] }>();

const context = useOmbraRoot();
const index = computed(() => Math.max(0, activeIndex(context.gallery)));
const viewing = computed(() => isOpen(context.gallery));
const active = computed(() => props.items[index.value]);

// Photos whose full-size file can paint.
const sharp = shallowReactive(new Set<string>());

watch(
  [viewing, index],
  ([open, at], _, onCleanup) => {
    if (!open) return;

    onCleanup(
      loadAhead(
        props.items,
        at,
        (itemId) => sharp.has(itemId),
        (itemId) => sharp.add(itemId),
      ),
    );
  },
  { flush: "post", immediate: true },
);

function announce(_itemId: string, position: number, count: number) {
  const caption = props.items[position - 1]?.caption;

  return `Image ${position} of ${count}${caption ? `. ${caption}` : ""}`;
}

const arrows = [
  {
    by: -1,
    label: "Previous photo",
    slot: "ombra-previous",
    path: "M12 4 L6 10 L12 16",
    side: "start-2",
  },
  { by: 1, label: "Next photo", slot: "ombra-next", path: "M8 4 L14 10 L8 16", side: "end-2" },
] as const;
</script>

<!-- The counter, arrows, caption and strip are the bench's own until they are parts (MAR-773). -->
<template>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-viewer">
      <OmbraTitle class="sr-only">{{ active?.alt }}</OmbraTitle>
      <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
        <div data-slot="ombra-chrome">
          <header
            class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
          >
            <span
              data-slot="ombra-counter"
              class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
              >{{ index + 1 }} / {{ items.length }}</span
            >
            <OmbraClose aria-label="Close">
              <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                <path
                  d="M5 5 L15 15 M15 5 L5 15"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </OmbraClose>
          </header>
        </div>
        <div class="relative min-h-0 min-w-0 flex-1">
          <OmbraSlides v-slot="{ index: at, itemId }" aria-label="Photographs" :announce="announce">
            <OmbraSlide
              v-if="items[at]"
              :item-id="itemId"
              :aria-label="`${at + 1} of ${items.length}`"
            >
              <OmbraMedia
                :width="items[at].width"
                :height="items[at].height"
                class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
              >
                <img
                  data-slot="ombra-image"
                  :data-active="at === index ? 'true' : 'false'"
                  sizes="100vw"
                  :srcset="sharp.has(itemId) ? items[at].srcSet : undefined"
                  :src="sharp.has(itemId) ? items[at].src : items[at].thumbSrc"
                  :alt="at === index ? items[at].alt : ''"
                  :fetchpriority="at === index ? 'high' : 'low'"
                  :width="items[at].width"
                  :height="items[at].height"
                  draggable="false"
                  class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
                />
                <span
                  data-slot="ombra-media-fallback"
                  class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
                >
                  This photo could not load.
                </span>
              </OmbraMedia>
            </OmbraSlide>
          </OmbraSlides>
          <div
            v-for="arrow in arrows"
            :key="arrow.slot"
            data-slot="ombra-chrome"
            :class="['pointer-events-none absolute inset-y-0 flex items-center', arrow.side]"
          >
            <button
              type="button"
              :data-slot="arrow.slot"
              :aria-label="arrow.label"
              :disabled="!items[index + arrow.by]"
              class="pointer-events-auto inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-(--ombra-surface)/40 text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30"
              @click="context.step(arrow.by)"
            >
              <svg viewBox="0 0 20 20" class="size-5 rtl:-scale-x-100" aria-hidden="true">
                <path
                  :d="arrow.path"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
        <div data-slot="ombra-chrome">
          <footer
            class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
          >
            <div
              data-slot="ombra-caption"
              class="mb-3 box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80 [@media(max-height:30rem)]:mb-0"
            >
              {{ active?.caption }}
            </div>
            <VueStrip v-if="items.length > 1" :items="items" :index="index" />
          </footer>
        </div>
      </div>
    </OmbraContent>
  </OmbraPortal>
</template>
