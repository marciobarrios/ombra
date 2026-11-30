"use client";

// A masonry layout for `OmbraGallery`: columns of equal width, each photo at its own aspect
// ratio, uncropped. The DOM keeps item order, so Tab, the viewer's slides and the reading
// order agree; only the placement is in columns. Plain CSS grid, no measuring: it renders on
// the server and reflows with the page, so a close lands on the tile wherever it moved.

import { cn } from "cn";
import type { CSSProperties } from "react";

import { MASONRY_GAP, masonryLayout, photoRatio } from "./gallery-layout";
import { OmbraGalleryTile, useOmbraGalleryItems } from "./ombra-gallery";

export type OmbraMasonryProps = {
  /** Class on the masonry grid. */
  className?: string;
};

/** Custom properties the classes read: the gap, and each tile's placement at each width. */
type LayoutStyle = CSSProperties & Record<`--${string}`, number>;

/**
 * Column counts: below 768px, and from 768px. Edit both here and in the classes below. The
 * gap is `MASONRY_GAP`, a share of the column width, so placement and paint agree.
 */
const NARROW = 2;
const WIDE = 3;

export function OmbraMasonry({ className }: OmbraMasonryProps) {
  const items = useOmbraGalleryItems();
  const ratios = items.map(photoRatio);
  const narrow = masonryLayout(ratios, NARROW);
  const wide = masonryLayout(ratios, WIDE);
  const gapStyle: LayoutStyle = { "--ombra-masonry-gap": MASONRY_GAP };

  return (
    <div
      data-slot="ombra-masonry"
      style={gapStyle}
      className={cn(
        // Every tile sits in the first row of its column and is pushed down by a top margin:
        // the height of the tiles above it plus their gaps. A percentage margin resolves
        // against the column's width, so `top * 100%` is that height at any width, and the
        // grid grows to the longest column by itself. The column gap is the same share of a
        // column, written as a share of the grid's width.
        "grid grid-cols-2 items-start gap-x-[calc(100%*var(--ombra-masonry-gap)/(2+var(--ombra-masonry-gap)))] md:grid-cols-3 md:gap-x-[calc(100%*var(--ombra-masonry-gap)/(3+2*var(--ombra-masonry-gap)))]",
        className,
      )}
    >
      {items.map((item, index) => {
        const small = narrow[index]!;
        const large = wide[index]!;

        const style: LayoutStyle = {
          aspectRatio: ratios[index],
          "--ombra-masonry-narrow-column": small.column,
          "--ombra-masonry-narrow-top": small.top,
          "--ombra-masonry-wide-column": large.column,
          "--ombra-masonry-wide-top": large.top,
        };

        return (
          <OmbraGalleryTile
            key={item.id}
            item={item}
            sizes="(min-width: 768px) 33vw, 50vw"
            className="col-(--ombra-masonry-column) row-start-1 mt-[calc(var(--ombra-masonry-top)*100%)] [--ombra-masonry-column:var(--ombra-masonry-narrow-column)] [--ombra-masonry-top:var(--ombra-masonry-narrow-top)] md:[--ombra-masonry-column:var(--ombra-masonry-wide-column)] md:[--ombra-masonry-top:var(--ombra-masonry-wide-top)]"
            style={style}
          />
        );
      })}
    </div>
  );
}
