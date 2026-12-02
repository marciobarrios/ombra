"use client";

import {
  OmbraGallery,
  OmbraGalleryTile,
  useOmbraGalleryItems,
} from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

import { landscapes } from "./landscapes";

// `frame` is the crop the gallery's own layouts use. The grid below crops to squares itself,
// and the viewer always shows the whole photo, landscape or portrait.
const items: readonly OmbraGalleryItem[] = landscapes.map((photo) => ({
  ...photo,
  frame: "1 / 1",
}));

export function CroppedThumbnails() {
  return (
    <OmbraGallery items={items}>
      <SquareGrid />
    </OmbraGallery>
  );
}

/** A layout of its own: equal squares with a gap, in item order. */
function SquareGrid() {
  const tiles = useOmbraGalleryItems();

  return (
    <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
      {tiles.map((item) => (
        <OmbraGalleryTile
          key={item.id}
          item={item}
          sizes="(min-width: 640px) 25vw, 33vw"
          className="aspect-square"
        />
      ))}
    </div>
  );
}
