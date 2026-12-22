import type { SpikePhoto } from "../photos";

/** What one bench shows. */
export type GalleryRecipe = {
  items: readonly SpikePhoto[];
  layout: "masonry" | "squares";
  /** Shows the thumbnail strip. */
  thumbnails: boolean;
  /** The full-size image's `sizes`. */
  sizes: string;
  /** Shows the thumbnail until the full-size file has decoded, not that file from the start. */
  decodesAhead: boolean;
  zooms: (index: number) => boolean;
  slideLabel: (item: SpikePhoto, position: number, count: number) => string;
  labels: Record<"close" | "zoomIn" | "zoomOut" | "zoomReset" | "previous" | "next", string>;
};
