/** @jsxImportSource @solidjs/web */
import { OmbraGallery } from "@ombra/solid/ombra-gallery";
import { render } from "@solidjs/web";
import { parseMorphEngine } from "@useombra/core/types";

import { photos, spikePhotos } from "../photos";
import { videoItems } from "../recipes/recipe-items";
import { zoomRecipe } from "../vanilla/recipe";
import { SolidRecipesBench } from "./solid-recipes-bench";
import { SolidRootHarness } from "./solid-root-harness";
import { SolidZoomBench } from "./solid-zoom-bench";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

function galleryItems(query: URLSearchParams) {
  if (query.get("bench") === "video") return videoItems;

  const count = Number(query.get("photos"));

  return Number.isInteger(count) && count >= 1 && count <= 5000 ? spikePhotos(count) : photos;
}

function benchFor(query: URLSearchParams) {
  switch (query.get("bench")) {
    case "root":
      return <SolidRootHarness />;
    case "recipes":
      return <SolidRecipesBench />;
    case "zoom":
      return <SolidZoomBench recipe={zoomRecipe(query.get("zoom"))} />;
    default:
      return (
        <OmbraGallery
          items={galleryItems(query)}
          morph={parseMorphEngine(query.get("engine"))}
          morphFallback={query.get("fallback") === "auto" ? "auto" : "off"}
          slow={query.get("slow") === "1"}
        />
      );
  }
}

export function mountSolidBench(host: HTMLElement, query: URLSearchParams): () => void {
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  // This renders synchronously, so the triggers work as soon as it returns.
  const unmount = render(() => benchFor(query), host);

  return () => {
    unmount();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
