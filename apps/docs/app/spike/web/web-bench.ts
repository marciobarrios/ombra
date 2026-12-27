import "@useombra/web";

import { photos, spikePhotos } from "../photos";
import { videoItems } from "../recipes/recipe-items";
import { zoomRecipe } from "../vanilla/recipe";
import { titleViewer } from "./web-gallery";
import { zoomHtml } from "./web-html";
import { mountRecipesBench } from "./web-recipes-bench";
import { mountRootBench } from "./web-root-bench";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_ombra-trigger:nth-child(odd)>button]:-rotate-4 [&_ombra-trigger:nth-child(even)>button]:[transform:rotate(3deg)]";

function galleryItems(query: URLSearchParams) {
  if (query.get("bench") === "video") return videoItems;

  const count = Number(query.get("photos"));

  return Number.isInteger(count) && count >= 1 && count <= 5000 ? spikePhotos(count) : photos;
}

function mountZoomBench(host: HTMLElement, query: URLSearchParams) {
  const recipe = zoomRecipe(query.get("zoom"));

  host.innerHTML = zoomHtml(recipe);

  const root = host.querySelector("ombra-root");

  return root ? titleViewer(root, recipe.items) : undefined;
}

function mountSpikeBench(host: HTMLElement, query: URLSearchParams) {
  if (query.get("tilt") === "1") host.className = TILTED;

  const gallery = document.createElement("ombra-gallery");

  gallery.setAttribute("morph", query.get("engine") ?? "flip");
  gallery.setAttribute("morph-fallback", query.get("fallback") === "auto" ? "auto" : "off");
  gallery.toggleAttribute("slow", query.get("slow") === "1");
  gallery.items = galleryItems(query);
  host.append(gallery);

  return undefined;
}

function mountBench(host: HTMLElement, query: URLSearchParams) {
  switch (query.get("bench")) {
    case "root":
      return mountRootBench(host);
    case "recipes":
      return mountRecipesBench(host);
    case "zoom":
      return mountZoomBench(host, query);
    default:
      return mountSpikeBench(host, query);
  }
}

export function mountWebBench(host: HTMLElement, query: URLSearchParams): () => void {
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  const stop = mountBench(host, query);

  return () => {
    stop?.();
    host.replaceChildren();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
