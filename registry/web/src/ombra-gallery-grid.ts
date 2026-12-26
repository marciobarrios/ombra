import type { OmbraGalleryItem } from "@useombra/core/types";

import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
  overflowLayout,
} from "../../ombra/gallery-layout";
import { OmbraGalleryLayoutElement } from "./ombra-gallery-layout";

/**
 * The layout `<ombra-gallery>` makes when it holds none: columns of equal width, each tile in its
 * item's `frame`, stacked without gaps. Each photo goes to the shortest column, so Tab and the
 * viewer's slides follow the item order. Give each item a `frame` of its `width / height` for an
 * uncropped masonry.
 */
export class OmbraGalleryGridElement extends OmbraGalleryLayoutElement {
  protected split(count: number) {
    return overflowLayout(count);
  }

  protected classesFor() {
    return MASONRY_GRID;
  }

  protected place(items: readonly OmbraGalleryItem[]) {
    const tiles = masonryClasses(items.map((item) => frameRatio(item.frame)));

    return (position: number) => ({
      sizes: "(min-width: 768px) 33vw, 50vw",
      className: tiles[position],
    });
  }
}
