"use client";

import { OmbraBento } from "@/components/ombra/ombra-bento";
import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";
import { OmbraMosaic } from "@/components/ombra/ombra-mosaic";

import { landscapes } from "./landscapes";

// Each tile keeps its photo's own shape. The mosaic sizes its rows from these frames.
const items: readonly OmbraGalleryItem[] = landscapes.map((photo) => ({
  ...photo,
  frame: `${photo.width} / ${photo.height}`,
}));

export function BentoAndMosaic() {
  return (
    <div className="flex flex-col gap-8">
      {/* Five tiles for twelve photos: the fifth reads "+8" and opens the first photo without a tile. */}
      <OmbraGallery items={items}>
        <OmbraBento overflowLabel={(hidden) => `Show ${hidden} more landscapes`} />
      </OmbraGallery>

      {/* The same photos in justified rows, eight tiles at most: the eighth reads "+5". */}
      <OmbraGallery items={items}>
        <OmbraMosaic
          max={8}
          overflowLabel={(hidden) => `Show ${hidden} more landscapes in the mosaic`}
          className="[--ombra-row-height:8rem]"
        />
      </OmbraGallery>
    </div>
  );
}
