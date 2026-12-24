<script setup lang="ts">
import OmbraBackdrop from "@ombra/vue/ombra-backdrop.vue";
import OmbraCaption from "@ombra/vue/ombra-caption.vue";
import OmbraChrome from "@ombra/vue/ombra-chrome.vue";
import OmbraClose from "@ombra/vue/ombra-close.vue";
import OmbraContent from "@ombra/vue/ombra-content.vue";
import { useOmbraRoot } from "@ombra/vue/ombra-context";
import OmbraCounter from "@ombra/vue/ombra-counter.vue";
import OmbraNext from "@ombra/vue/ombra-next.vue";
import OmbraPortal from "@ombra/vue/ombra-portal.vue";
import OmbraPrevious from "@ombra/vue/ombra-previous.vue";
import OmbraSlide from "@ombra/vue/ombra-slide.vue";
import OmbraSlides from "@ombra/vue/ombra-slides.vue";
import OmbraThumbnail from "@ombra/vue/ombra-thumbnail.vue";
import OmbraThumbnails from "@ombra/vue/ombra-thumbnails.vue";
import OmbraTitle from "@ombra/vue/ombra-title.vue";
import OmbraZoomIn from "@ombra/vue/ombra-zoom-in.vue";
import OmbraZoomOut from "@ombra/vue/ombra-zoom-out.vue";
import OmbraZoomReset from "@ombra/vue/ombra-zoom-reset.vue";
import OmbraZoom from "@ombra/vue/ombra-zoom.vue";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import { computed, shallowReactive, watch } from "vue";

import type { GalleryRecipe } from "../vanilla/recipe";
import VueIcon from "./vue-icon.vue";
import VueMedia from "./vue-media.vue";

const props = defineProps<{ recipe: GalleryRecipe }>();

const context = useOmbraRoot();
const items = computed(() => props.recipe.items);
const index = computed(() => Math.max(0, activeIndex(context.gallery)));
const viewing = computed(() => isOpen(context.gallery));
const active = computed(() => items.value[index.value]);

// Photos whose full-size file can paint.
const sharp = shallowReactive(new Set<string>());

watch(
  [viewing, index],
  ([open, at], _, onCleanup) => {
    if (!open || !props.recipe.decodesAhead) return;

    onCleanup(
      loadAhead(
        items.value,
        at,
        (itemId) => sharp.has(itemId),
        (itemId) => sharp.add(itemId),
      ),
    );
  },
  { flush: "post", immediate: true },
);

function announce(_itemId: string, position: number, count: number) {
  const item = items.value[position - 1];
  const slide = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

  return item?.caption ? `${slide}. ${item.caption}` : slide;
}

const media = (at: number) => {
  const item = items.value[at];

  return item
    ? {
        item,
        active: at === index.value,
        full: !props.recipe.decodesAhead || sharp.has(item.id),
        sizes: props.recipe.sizes,
      }
    : null;
};
</script>

<template>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-viewer">
      <OmbraTitle class="sr-only">{{ active?.alt }}</OmbraTitle>
      <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
        <OmbraChrome>
          <header
            class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
          >
            <OmbraCounter
              class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
            />
            <div class="flex items-center gap-1">
              <OmbraZoomOut :aria-label="recipe.labels.zoomOut">
                <VueIcon path="M4 10 H16" />
              </OmbraZoomOut>
              <OmbraZoomReset :aria-label="recipe.labels.zoomReset">
                <VueIcon path="M5 5 H15 V15 H5 Z" />
              </OmbraZoomReset>
              <OmbraZoomIn :aria-label="recipe.labels.zoomIn">
                <VueIcon path="M10 4 V16 M4 10 H16" />
              </OmbraZoomIn>
              <OmbraClose :aria-label="recipe.labels.close">
                <VueIcon path="M5 5 L15 15 M15 5 L5 15" />
              </OmbraClose>
            </div>
          </header>
        </OmbraChrome>
        <div class="relative min-h-0 min-w-0 flex-1">
          <OmbraSlides v-slot="{ index: at, itemId }" aria-label="Photographs" :announce="announce">
            <OmbraSlide
              v-if="items[at]"
              :item-id="itemId"
              :aria-label="recipe.slideLabel(items[at], at + 1, items.length)"
            >
              <OmbraZoom v-if="!items[at].video && recipe.zooms(at)">
                <VueMedia v-bind="media(at)!" />
              </OmbraZoom>
              <VueMedia v-else v-bind="media(at)!" />
            </OmbraSlide>
          </OmbraSlides>
          <OmbraChrome class="pointer-events-none absolute inset-y-0 start-2 flex items-center">
            <OmbraPrevious
              :aria-label="recipe.labels.previous"
              class="pointer-events-auto bg-(--ombra-surface)/40"
            >
              <VueIcon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
            </OmbraPrevious>
          </OmbraChrome>
          <OmbraChrome class="pointer-events-none absolute inset-y-0 end-2 flex items-center">
            <OmbraNext
              :aria-label="recipe.labels.next"
              class="pointer-events-auto bg-(--ombra-surface)/40"
            >
              <VueIcon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
            </OmbraNext>
          </OmbraChrome>
        </div>
        <OmbraChrome>
          <footer
            class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
          >
            <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">{{
              active?.caption
            }}</OmbraCaption>
            <OmbraThumbnails
              v-if="recipe.thumbnails"
              aria-label="Thumbnails"
              class="[@media(max-height:30rem)]:hidden"
            >
              <OmbraThumbnail
                v-for="item in items"
                :key="item.id"
                :item-id="item.id"
                :aria-label="item.alt"
                class="relative"
              >
                <img
                  :src="item.thumbSrc"
                  alt=""
                  class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                />
              </OmbraThumbnail>
            </OmbraThumbnails>
          </footer>
        </OmbraChrome>
      </div>
    </OmbraContent>
  </OmbraPortal>
</template>
