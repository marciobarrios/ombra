"use client";

// A justified mosaic layout for `OmbraGallery`: rows of equal height that fill the width, each
// photo in its own frame, in reading order, with a "+N" tile when `max` leaves photos out.
// Plain CSS flexbox, so it reflows at any width.

import { cn } from "cn";

import { frameRatio, overflowIndex, overflowLayout, ratioClasses } from "./gallery-layout";
import { OmbraGalleryTile, useOmbraGalleryItems } from "./ombra-gallery";
import type { OmbraGalleryItem } from "./ombra-gallery";
import { useOmbraState } from "./ombra-root";

export type OmbraMosaicProps = {
  /** The most tiles to show, the overflow tile included. Leave it out to show every photo. */
  max?: number;
  /** The overflow tile's accessible name. Defaults to "N more photos". */
  overflowLabel?: (hidden: number) => string;
  /** Class on the mosaic. Set `--ombra-row-height` here or on an ancestor to change the row height. */
  className?: string;
};

const SIZES = "(min-width: 768px) 40vw, 70vw";

// The tile grows by its ratio from a width of its ratio times the row height, and keeps that
// ratio. A row of one wide photo on a narrow screen would stretch far past the target height.
// The cap crops it instead: the thumbnail is a cover crop anyway.
function tileClasses(item: OmbraGalleryItem): string {
  return cn(
    "max-h-[calc(var(--ombra-mosaic-row)*1.5)] grow-(--ombra-ratio) basis-[calc(var(--ombra-ratio)*var(--ombra-mosaic-row))]",
    ratioClasses(frameRatio(item.frame)),
  );
}

function morePhotos(hidden: number): string {
  return `${hidden} more photos`;
}

export function OmbraMosaic({ max, overflowLabel = morePhotos, className }: OmbraMosaicProps) {
  const items = useOmbraGalleryItems();
  const { phase, index } = useOmbraState();
  const { regular, hidden } = overflowLayout(items.length, max);

  const openIndex = phase === "closed" ? -1 : index;
  const firstHidden = hidden > 0 ? items[regular] : undefined;
  const overflow = firstHidden ? items[overflowIndex(openIndex, regular, items.length)] : undefined;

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
      {items.slice(0, regular).map((item) => (
        <OmbraGalleryTile key={item.id} item={item} sizes={SIZES} className={tileClasses(item)} />
      ))}
      {firstHidden && overflow && (
        <OmbraGalleryTile
          key="overflow"
          item={overflow}
          sizes={SIZES}
          aria-label={overflowLabel(hidden)}
          data-overflow=""
          // The tile keeps the first hidden photo's shape while it shows another one, so the
          // rows behind the open viewer don't reflow. Its photo is a cover crop.
          className={tileClasses(firstHidden)}
        >
          {/* Hidden while the viewer is open, so the close lands on the bare photo and the
              count fades back in after it. */}
          <span
            aria-hidden="true"
            data-slot="ombra-mosaic-count"
            className={cn(
              "absolute inset-0 grid place-items-center rounded-[inherit] bg-black/50 text-2xl font-medium text-white tabular-nums transition-opacity duration-200 motion-reduce:transition-none",
              phase !== "closed" && "opacity-0",
            )}
          >
            +{hidden}
          </span>
        </OmbraGalleryTile>
      )}
    </div>
  );
}

// From Ombra 0.1.0, item @ombra/ombra-mosaic. Upgrade guide: https://www.useombra.dev/docs/upgrading
