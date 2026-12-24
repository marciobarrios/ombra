<!--
The viewer of `OmbraGallery`, inside its root: every photo or video, the controls, the caption and the
thumbnail strip.
-->
<script setup lang="ts">
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { computed, shallowReactive, watch } from "vue";

import OmbraBackdrop from "./ombra-backdrop.vue";
import OmbraCaption from "./ombra-caption.vue";
import OmbraChrome from "./ombra-chrome.vue";
import OmbraClose from "./ombra-close.vue";
import OmbraContent from "./ombra-content.vue";
import { useOmbraRoot } from "./ombra-context";
import OmbraCounter from "./ombra-counter.vue";
import OmbraGalleryMedia from "./ombra-gallery-media.vue";
import OmbraIcon from "./ombra-icon.vue";
import OmbraNext from "./ombra-next.vue";
import OmbraPortal from "./ombra-portal.vue";
import OmbraPrevious from "./ombra-previous.vue";
import OmbraSlide from "./ombra-slide.vue";
import OmbraSlides from "./ombra-slides.vue";
import OmbraThumbnail from "./ombra-thumbnail.vue";
import OmbraThumbnails from "./ombra-thumbnails.vue";
import OmbraTitle from "./ombra-title.vue";
import OmbraZoomIn from "./ombra-zoom-in.vue";
import OmbraZoomOut from "./ombra-zoom-out.vue";
import OmbraZoomReset from "./ombra-zoom-reset.vue";
import OmbraZoom from "./ombra-zoom.vue";

const { items } = defineProps<{ items: readonly OmbraGalleryItem[]; thumbnails: boolean }>();

const context = useOmbraRoot();
const index = computed(() => Math.max(0, activeIndex(context.gallery)));
const viewing = computed(() => isOpen(context.gallery));
const active = computed(() => items[index.value]);

// Photos whose full-size source has decoded, so the slide can drop its thumbnail. They stay, so
// changing selection never downgrades an outgoing photo.
const sharp = shallowReactive(new Set<string>());

watch(
  [viewing, index, () => items],
  ([open, at, photos], _, onCleanup) => {
    if (!open) return;

    onCleanup(
      loadAhead(
        photos,
        at,
        (itemId) => sharp.has(itemId),
        (itemId) => sharp.add(itemId),
      ),
    );
  },
  { flush: "post", immediate: true },
);

function announce(itemId: string, position: number, count: number) {
  const item = items.find((candidate) => candidate.id === itemId);
  const slide = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

  return item?.caption ? `${slide}. ${item.caption}` : slide;
}
</script>

<template>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-viewer">
      <OmbraTitle class="sr-only">{{ active?.alt || active?.caption || "Photo" }}</OmbraTitle>
      <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
        <OmbraChrome>
          <header
            class="flex touch-none flex-col gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 flex-col items-start gap-2">
                <OmbraCounter
                  class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
                />
              </div>
              <div class="flex items-center gap-1">
                <OmbraZoomOut aria-label="Zoom out"><OmbraIcon path="M4 10 H16" /></OmbraZoomOut>
                <OmbraZoomReset aria-label="Reset zoom">
                  <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                    <rect
                      x="5"
                      y="5"
                      width="10"
                      height="10"
                      rx="1.5"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.6"
                    />
                  </svg>
                </OmbraZoomReset>
                <OmbraZoomIn aria-label="Zoom in">
                  <OmbraIcon path="M10 4 V16 M4 10 H16" />
                </OmbraZoomIn>
                <OmbraClose aria-label="Close">
                  <OmbraIcon path="M5 5 L15 15 M15 5 L5 15" />
                </OmbraClose>
              </div>
            </div>
          </header>
        </OmbraChrome>

        <div class="relative min-h-0 min-w-0 flex-1">
          <!-- Only the slides near view are rendered, from their index (MAR-581). -->
          <OmbraSlides v-slot="{ index: at, itemId }" aria-label="Photographs" :announce="announce">
            <OmbraSlide
              v-if="items[at]"
              :item-id="itemId"
              :aria-label="`${at + 1} of ${items.length}`"
            >
              <!-- A video slide does not zoom. -->
              <OmbraGalleryMedia
                v-if="items[at].video"
                :item="items[at]"
                :active="at === index"
                :decoded="sharp.has(itemId)"
              />
              <OmbraZoom v-else>
                <OmbraGalleryMedia
                  :item="items[at]"
                  :active="at === index"
                  :decoded="sharp.has(itemId)"
                />
              </OmbraZoom>
            </OmbraSlide>
          </OmbraSlides>
          <OmbraChrome
            class="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-[max(0.5rem,env(safe-area-inset-left))] rtl:ps-[max(0.5rem,env(safe-area-inset-right))]"
          >
            <div data-slot="ombra-nav" class="flex">
              <!-- Right to left, previous points right and next points left. -->
              <OmbraPrevious
                aria-label="Previous photo"
                class="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <OmbraIcon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
              </OmbraPrevious>
            </div>
          </OmbraChrome>
          <OmbraChrome
            class="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-[max(0.5rem,env(safe-area-inset-right))] rtl:pe-[max(0.5rem,env(safe-area-inset-left))]"
          >
            <div data-slot="ombra-nav" class="flex">
              <OmbraNext
                aria-label="Next photo"
                class="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <OmbraIcon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
              </OmbraNext>
            </div>
          </OmbraChrome>
        </div>

        <OmbraChrome>
          <footer
            class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
          >
            <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">{{
              active?.caption
            }}</OmbraCaption>
            <!-- A short landscape phone needs the height for the photo; the arrows still navigate. -->
            <OmbraThumbnails
              v-if="thumbnails"
              aria-label="Thumbnails"
              class="[@media(max-height:30rem)]:hidden"
            >
              <OmbraThumbnail
                v-for="item in items"
                :key="item.id"
                :item-id="item.id"
                :aria-label="item.video ? `Video: ${item.alt}` : item.alt"
                class="relative"
              >
                <!-- The grid's source, so the strip costs no extra request. -->
                <img
                  :src="item.thumbSrc"
                  alt=""
                  class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                />
                <!-- A small play mark, so a video reads as one at a glance. -->
                <span
                  v-if="item.video"
                  data-slot="ombra-video-marker"
                  aria-hidden="true"
                  class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <svg viewBox="0 0 24 24" class="size-2.5" aria-hidden="true">
                    <path
                      d="M8 6 L18 12 L8 18 Z"
                      fill="currentColor"
                      stroke="currentColor"
                      stroke-width="3"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
              </OmbraThumbnail>
            </OmbraThumbnails>
          </footer>
        </OmbraChrome>
      </div>
    </OmbraContent>
  </OmbraPortal>
</template>
