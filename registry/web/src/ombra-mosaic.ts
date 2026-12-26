import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";

import { frameRatio, overflowLayout, ratioClasses } from "../../ombra/gallery-layout";
import { OmbraOverflowLayoutElement } from "./ombra-gallery-layout";

// Each tile grows in proportion to its width over height, so every tile in a row stretches to the
// same height. The trailing spacer takes the last row's spare width, so that row keeps the target
// height instead of stretching. `--ombra-row-height` overrides the responsive default at every width.
const ROWS =
  "flex flex-wrap items-start gap-2 [--ombra-mosaic-row:var(--ombra-row-height,8rem)] after:grow-[1000] after:content-[''] md:[--ombra-mosaic-row:var(--ombra-row-height,12rem)]";

// The tile grows by its ratio from a width of its ratio times the row height, and keeps that ratio. A
// row of one wide photo on a narrow screen would stretch far past the target height. The cap crops
// it instead: the thumbnail is a cover crop anyway.
const TILE =
  "max-h-[calc(var(--ombra-mosaic-row)*1.5)] grow-(--ombra-ratio) basis-[calc(var(--ombra-ratio)*var(--ombra-mosaic-row))]";

/**
 * A justified mosaic layout for `<ombra-gallery>`: rows of equal height that fill the width, each
 * photo in its own frame, in reading order. `max` is the most tiles to show, and leaves the rest
 * behind a "+N" tile; without it every photo shows. Plain CSS flexbox, so it reflows at any width.
 * Set `--ombra-row-height` on it or on an ancestor to change the row height.
 */
export class OmbraMosaicElement extends OmbraOverflowLayoutElement {
  protected split(count: number) {
    return overflowLayout(count, this.max);
  }

  protected classesFor() {
    return ROWS;
  }

  protected place(items: readonly OmbraGalleryItem[]) {
    return (position: number) => ({
      sizes: "(min-width: 768px) 40vw, 70vw",
      className: cn(TILE, ratioClasses(frameRatio(items[position]?.frame ?? ""))),
    });
  }
}
