import OmbraGallery from "@ombra/svelte/ombra-gallery.svelte";
import { parseMorphEngine } from "@useombra/core/types";
import { flushSync, mount, unmount } from "svelte";

import { photos, spikePhotos } from "../photos";
import { videoItems } from "../recipes/recipe-items";
import { zoomRecipe } from "../vanilla/recipe";
import SvelteRecipesBench from "./svelte-recipes-bench.svelte";
import SvelteRootHarness from "./svelte-root-harness.svelte";
import SvelteZoomBench from "./svelte-zoom-bench.svelte";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

function galleryItems(query: URLSearchParams) {
  if (query.get("bench") === "video") return videoItems;

  const count = Number(query.get("photos"));

  return Number.isInteger(count) && count >= 1 && count <= 5000 ? spikePhotos(count) : photos;
}

function mountBench(target: HTMLElement, query: URLSearchParams) {
  switch (query.get("bench")) {
    case "root":
      return mount(SvelteRootHarness, { target });
    case "recipes":
      return mount(SvelteRecipesBench, { target });
    case "zoom":
      return mount(SvelteZoomBench, {
        target,
        props: { recipe: zoomRecipe(query.get("zoom")) },
      });
    default:
      return mount(OmbraGallery, {
        target,
        props: {
          items: galleryItems(query),
          morph: parseMorphEngine(query.get("engine")),
          morphFallback: query.get("fallback") === "auto" ? "auto" : "off",
          slow: query.get("slow") === "1",
        },
      });
  }
}

export function mountSvelteBench(host: HTMLElement, query: URLSearchParams): () => void {
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  const bench = mountBench(host, query);

  // The triggers work as soon as they are on the page.
  flushSync();

  return () => {
    void unmount(bench);

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
