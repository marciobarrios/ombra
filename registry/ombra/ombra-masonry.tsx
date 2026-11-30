"use client";

// A masonry layout for `OmbraGallery`: columns of equal width, each photo at its own aspect
// ratio, uncropped. The DOM keeps item order, so Tab, the viewer's slides and the reading
// order agree; only the placement is in columns. It shares its placement with the default
// grid, which places each photo in its `frame` instead.

import { cn } from "cn";

import { MASONRY_GRID, MASONRY_TILE, masonryStyles, photoRatio } from "./gallery-layout";
import { OmbraGalleryTile, useOmbraGalleryItems } from "./ombra-gallery";

export type OmbraMasonryProps = {
  /** Class on the masonry grid. */
  className?: string;
};

export function OmbraMasonry({ className }: OmbraMasonryProps) {
  const items = useOmbraGalleryItems();
  const styles = masonryStyles(items.map(photoRatio));

  return (
    <div data-slot="ombra-masonry" style={styles.grid} className={cn(MASONRY_GRID, className)}>
      {items.map((item, index) => (
        <OmbraGalleryTile
          key={item.id}
          item={item}
          sizes="(min-width: 768px) 33vw, 50vw"
          className={MASONRY_TILE}
          style={styles.tiles[index]}
        />
      ))}
    </div>
  );
}
