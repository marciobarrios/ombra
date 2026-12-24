<!--
The viewer of `OmbraAlbum`, inside its root.
-->
<script setup lang="ts">
import OmbraAlbumPicture from "./ombra-album-picture.vue";
import type { OmbraAlbumPhoto } from "./ombra-album-picture.vue";
import OmbraBackdrop from "./ombra-backdrop.vue";
import OmbraCaption from "./ombra-caption.vue";
import OmbraChrome from "./ombra-chrome.vue";
import OmbraClose from "./ombra-close.vue";
import OmbraContent from "./ombra-content.vue";
import { useOmbraRoot } from "./ombra-context";
import OmbraCounter from "./ombra-counter.vue";
import OmbraIcon from "./ombra-icon.vue";
import OmbraMedia from "./ombra-media.vue";
import OmbraNext from "./ombra-next.vue";
import OmbraPortal from "./ombra-portal.vue";
import OmbraPrevious from "./ombra-previous.vue";
import OmbraSlide from "./ombra-slide.vue";
import OmbraSlides from "./ombra-slides.vue";
import OmbraTitle from "./ombra-title.vue";

defineProps<{ title: string; photos: readonly OmbraAlbumPhoto[] }>();

const context = useOmbraRoot();
</script>

<template>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-album">
      <OmbraChrome>
        <header
          data-slot="ombra-album-header"
          class="flex touch-none items-center gap-1 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))]"
        >
          <div class="flex min-w-0 flex-1 flex-col">
            <OmbraTitle class="truncate text-base font-medium">{{ title }}</OmbraTitle>
            <OmbraCounter
              v-slot="{ position, count }"
              class="font-mono text-xs whitespace-nowrap text-(--ombra-ink)/70 tabular-nums"
              >{{ position }} of {{ count }}</OmbraCounter
            >
          </div>
          <!-- Right to left, previous points right and next points left. -->
          <OmbraPrevious aria-label="Previous photo">
            <OmbraIcon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
          </OmbraPrevious>
          <OmbraNext aria-label="Next photo">
            <OmbraIcon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
          </OmbraNext>
          <OmbraClose aria-label="Close album">
            <OmbraIcon path="M5 5 L15 15 M15 5 L5 15" />
          </OmbraClose>
        </header>
      </OmbraChrome>

      <div class="relative min-h-0 min-w-0 flex-1">
        <!-- Album photos have no thumbnail to show while a slide mounts, so every one stays. -->
        <OmbraSlides v-slot="{ index, itemId }" :aria-label="title" :mount-reach="Infinity">
          <OmbraSlide
            v-if="photos[index]"
            :item-id="itemId"
            :aria-label="photos[index].alt"
            class="flex-col"
          >
            <div class="flex min-h-0 w-full flex-1 px-3 [container-type:size]">
              <OmbraMedia
                :width="photos[index].width"
                :height="photos[index].height"
                class="group/media rounded-[6px] data-[status=error]:bg-(--ombra-ink)/5"
              >
                <!-- `<picture>` lays out as its image, so the image fills the media itself. -->
                <OmbraAlbumPicture
                  :photo="photos[index]"
                  sizes="100vw"
                  class="h-full w-full rounded-[6px] object-contain group-data-[status=error]/media:opacity-0"
                />
                <!-- A failed photo keeps its box, and the viewer stays usable around it. -->
                <span
                  data-slot="ombra-media-fallback"
                  class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
                >
                  This photo could not load.
                </span>
              </OmbraMedia>
            </div>
            <OmbraChrome
              class="w-full pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
            >
              <OmbraCaption
                :described="itemId === context.gallery.activeId && Boolean(photos[index].caption)"
                >{{ photos[index].caption }}</OmbraCaption
              >
            </OmbraChrome>
          </OmbraSlide>
        </OmbraSlides>
      </div>
    </OmbraContent>
  </OmbraPortal>
</template>
