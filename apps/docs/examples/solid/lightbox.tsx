import { For, Show } from "solid-js";

import { OmbraBackdrop } from "@/components/ombra/ombra-backdrop";
import { OmbraClose } from "@/components/ombra/ombra-close";
import { OmbraContent } from "@/components/ombra/ombra-content";
import { OmbraMedia } from "@/components/ombra/ombra-media";
import { OmbraPortal } from "@/components/ombra/ombra-portal";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraSlide } from "@/components/ombra/ombra-slide";
import { OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";
import { OmbraZoom } from "@/components/ombra/ombra-zoom";

import { photos } from "./photos";

export function Lightbox() {
  return (
    <OmbraRoot itemIds={photos.map((photo) => photo.id)}>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <For each={photos}>
          {(photo) => (
            <OmbraTrigger itemId={photo.id} class="block aspect-square overflow-hidden rounded-md">
              <img
                src={photo.thumbSrc}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                class="size-full object-cover"
              />
            </OmbraTrigger>
          )}
        </For>
      </div>

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label="Photos">
          <header class="flex justify-end p-3">
            <OmbraClose aria-label="Close">×</OmbraClose>
          </header>
          <div class="min-h-0 flex-1 pb-3">
            {/* Called only for the slides near view, so a large gallery stays light. */}
            <OmbraSlides>
              {(index, itemId) => (
                <Show when={photos[index()]}>
                  {(photo) => (
                    <OmbraSlide itemId={itemId} aria-label={photo().alt}>
                      <OmbraZoom>
                        <OmbraMedia width={photo().width} height={photo().height}>
                          <img
                            src={photo().src}
                            alt=""
                            width={photo().width}
                            height={photo().height}
                            draggable="false"
                            class="rounded-[6px]"
                          />
                        </OmbraMedia>
                      </OmbraZoom>
                    </OmbraSlide>
                  )}
                </Show>
              )}
            </OmbraSlides>
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
