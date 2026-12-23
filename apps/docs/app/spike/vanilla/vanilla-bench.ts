import { parseMorphEngine } from "@useombra/core/types";

import { photos, spikePhotos } from "../photos";
import type { SpikePhoto } from "../photos";
import { mountVanillaGallery } from "./vanilla-gallery";
import type { GalleryRecipe } from "./recipe";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

/** The gallery `/spike` shows, with the labels of the `ombra-gallery` recipe. */
function spikeRecipe(items: readonly SpikePhoto[]): GalleryRecipe {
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
function zoomRecipe(mode: string | null): GalleryRecipe {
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

export function mountVanillaBench(host: HTMLElement, query: URLSearchParams): () => void {
  const count = Number(query.get("photos"));
  const counted = Number.isInteger(count) && count >= 1 && count <= 5000;
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  const unmount = mountVanillaGallery(
    host,
    query.get("bench") === "zoom"
      ? zoomRecipe(query.get("zoom"))
      : spikeRecipe(counted ? spikePhotos(count) : photos),
    {
      engine: parseMorphEngine(query.get("engine")),
      slow: query.get("slow") === "1",
      fallback: query.get("fallback") === "auto" ? "auto" : "off",
    },
  );

  return () => {
    unmount();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
