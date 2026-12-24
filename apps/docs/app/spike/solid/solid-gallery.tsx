/** @jsxImportSource @solidjs/web */
import { OmbraRoot } from "@ombra/solid/ombra-root";
import { OmbraTrigger } from "@ombra/solid/ombra-trigger";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import { For, createMemo } from "solid-js";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { SpikePhoto } from "../photos";
import { SolidViewer } from "./solid-viewer";

export function SolidGallery(props: {
  items: readonly SpikePhoto[];
  morph: MorphEngine;
  morphFallback: OmbraMorphFallback;
  slow: boolean;
}) {
  const tiles = createMemo(() => masonryClasses(props.items.map((item) => frameRatio(item.frame))));

  return (
    <OmbraRoot
      itemIds={props.items.map((item) => item.id)}
      morph={props.morph}
      morphFallback={props.morphFallback}
      slow={props.slow}
    >
      <div data-slot="ombra-root" class="text-foreground">
        <div data-slot="ombra-gallery-grid" class={MASONRY_GRID}>
          <For each={props.items}>
            {(item, index) => (
              <OmbraTrigger
                itemId={item.id}
                class={[
                  "block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                  tiles()[index()],
                ]}
              >
                <img
                  sizes="(min-width: 768px) 33vw, 50vw"
                  srcset={item.srcSet}
                  src={item.thumbSrc}
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  class="h-full w-full rounded-[inherit] object-cover"
                />
              </OmbraTrigger>
            )}
          </For>
        </div>
        <SolidViewer items={props.items} />
      </div>
    </OmbraRoot>
  );
}
