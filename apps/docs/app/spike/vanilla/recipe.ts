import { photos } from "../photos";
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

/** The gallery `/spike` shows, with the labels of the `ombra-gallery` recipe. */
export function spikeRecipe(items: readonly SpikePhoto[]): GalleryRecipe {
  return {
    items,
    layout: "masonry",
    // With one photo there is nowhere to go, as in the React recipe.
    thumbnails: items.length > 1,
    sizes: "100vw",
    decodesAhead: true,
    zooms: () => true,
    slideLabel: (_item, position, count) => `${position} of ${count}`,
    labels: {
      close: "Close",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      zoomReset: "Reset zoom",
      previous: "Previous photo",
      next: "Next photo",
    },
  };
}

/** The `/spike/zoom` bench: four photos, its labels, and `?zoom=` for the slides that zoom. */
export function zoomRecipe(mode: string | null): GalleryRecipe {
  return {
    items: photos.slice(0, 4),
    layout: "squares",
    thumbnails: false,
    // A small resting size, so a spec can see the zoom ask for a sharper file.
    sizes: "40vw",
    decodesAhead: false,
    zooms: (index) => mode !== "off" && (mode !== "first" || index === 0),
    slideLabel: (item) => item.alt,
    labels: {
      close: "Cerrar fotos",
      zoomIn: "Acercar",
      zoomOut: "Alejar",
      zoomReset: "Restablecer zoom",
      previous: "Foto anterior",
      next: "Foto siguiente",
    },
  };
}
