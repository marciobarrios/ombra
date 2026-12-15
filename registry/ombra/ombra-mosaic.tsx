"use client";

// A justified mosaic layout for `OmbraGallery`: rows of equal height that fill the width, each
// photo in its own frame, in reading order. Plain CSS flexbox, so it reflows at any width.

import { cn } from "cn";

import { frameRatio, ratioClasses } from "./gallery-layout";
import { OmbraGalleryTile, useOmbraGalleryItems } from "./ombra-gallery";

export type OmbraMosaicProps = {
  /** Class on the mosaic. Set `--ombra-row-height` here or on an ancestor to change the row height. */
  className?: string;
};

export function OmbraMosaic({ className }: OmbraMosaicProps) {
  const items = useOmbraGalleryItems();

  return (
    <div
      data-slot="ombra-mosaic"
      className={cn(
        // Each tile grows in proportion to its width over height, so every tile in a row
        // stretches to the same height. The trailing spacer takes the last row's spare width,
        // so that row keeps the target height instead of stretching. `--ombra-row-height`
        // overrides the responsive default at every width.
        "flex flex-wrap items-start gap-2 [--ombra-mosaic-row:var(--ombra-row-height,8rem)] after:grow-[1000] after:content-[''] md:[--ombra-mosaic-row:var(--ombra-row-height,12rem)]",
        className,
      )}
    >
      {items.map((item) => (
        <OmbraGalleryTile
          key={item.id}
          item={item}
          sizes="(min-width: 768px) 40vw, 70vw"
          // The tile grows by its ratio from a width of its ratio times the row height, and
          // keeps that ratio. A row of one wide photo on a narrow screen would stretch far past
          // the target height. The cap crops it instead: the thumbnail is a cover crop anyway.
          className={cn(
            "max-h-[calc(var(--ombra-mosaic-row)*1.5)] grow-(--ombra-ratio) basis-[calc(var(--ombra-ratio)*var(--ombra-mosaic-row))]",
            ratioClasses(frameRatio(item.frame)),
          )}
        />
      ))}
    </div>
  );
}
