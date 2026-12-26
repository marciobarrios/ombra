/** @jsxImportSource @solidjs/web */
import { OmbraBackdrop } from "@ombra/solid/ombra-backdrop";
import { OmbraClose } from "@ombra/solid/ombra-close";
import { OmbraContent } from "@ombra/solid/ombra-content";
import { OmbraMedia } from "@ombra/solid/ombra-media";
import { OmbraPortal } from "@ombra/solid/ombra-portal";
import { OmbraRoot } from "@ombra/solid/ombra-root";
import { OmbraSlide } from "@ombra/solid/ombra-slide";
import { OmbraSlides } from "@ombra/solid/ombra-slides";
import { OmbraTrigger } from "@ombra/solid/ombra-trigger";
import { OmbraZoom } from "@ombra/solid/ombra-zoom";
import { OmbraZoomIn } from "@ombra/solid/ombra-zoom-in";
import { OmbraZoomOut } from "@ombra/solid/ombra-zoom-out";
import { OmbraZoomReset } from "@ombra/solid/ombra-zoom-reset";
import { For, Show } from "solid-js";

import type { SpikePhoto } from "../photos";
import type { GalleryRecipe } from "../vanilla/recipe";
import { SolidPayloadTitle } from "./solid-payload-bench";

/** The `/spike/zoom` bench in Solid: a viewer composed from the parts, with its own labels. */
export function SolidZoomBench(props: { recipe: GalleryRecipe }) {
  const media = (item: SpikePhoto) => (
    <OmbraMedia
      width={item.width}
      height={item.height}
      class="rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
    >
      <img
        sizes={props.recipe.sizes}
        srcset={item.srcSet}
        src={item.src}
        alt=""
        width={item.width}
        height={item.height}
        draggable="false"
        class="rounded-[inherit]"
      />
    </OmbraMedia>
  );

  return (
    <OmbraRoot itemIds={props.recipe.items.map((item) => item.id)}>
      <div class="grid grid-cols-4 gap-3">
        <For each={props.recipe.items}>
          {(item) => (
            <OmbraTrigger
              itemId={item.id}
              class="block aspect-square overflow-hidden rounded-[6px]"
            >
              <img
                src={item.thumbSrc}
                alt={item.alt}
                width={item.width}
                height={item.height}
                class="h-full w-full object-cover"
              />
            </OmbraTrigger>
          )}
        </For>
      </div>
      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent data-slot="ombra-viewer">
          <SolidPayloadTitle />
          <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
            <header class="flex items-center justify-between gap-2 p-3">
              <OmbraClose aria-label={props.recipe.labels.close}>×</OmbraClose>
              <div class="flex gap-1">
                <OmbraZoomOut aria-label={props.recipe.labels.zoomOut}>−</OmbraZoomOut>
                <OmbraZoomReset aria-label={props.recipe.labels.zoomReset}>1</OmbraZoomReset>
                <OmbraZoomIn aria-label={props.recipe.labels.zoomIn}>+</OmbraZoomIn>
              </div>
            </header>
            <div class="min-h-0 flex-1">
              <OmbraSlides>
                {(index, itemId) => (
                  <Show when={props.recipe.items[index()]}>
                    {(item) => (
                      <OmbraSlide itemId={itemId} aria-label={item().alt}>
                        <Show when={props.recipe.zooms(index())} fallback={media(item())}>
                          <OmbraZoom>{media(item())}</OmbraZoom>
                        </Show>
                      </OmbraSlide>
                    )}
                  </Show>
                )}
              </OmbraSlides>
            </div>
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
