import { parseMorphEngine } from "@useombra/core/types";

import { photos, spikePhotos } from "../photos";
import { mountVanillaGallery } from "./vanilla-gallery";
import { spikeRecipe, zoomRecipe } from "./recipe";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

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
