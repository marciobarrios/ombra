import OmbraGallery from "@ombra/vue/ombra-gallery.vue";
import { parseMorphEngine } from "@useombra/core/types";
import { createApp, h } from "vue";

import { photos, spikePhotos } from "../photos";
import { videoItems } from "../recipes/recipe-items";
import { zoomRecipe } from "../vanilla/recipe";
import VueRecipesBench from "./vue-recipes-bench.vue";
import VueRootHarness from "./vue-root-harness.vue";
import VueZoomBench from "./vue-zoom-bench.vue";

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
      return h(VueRootHarness);
    case "recipes":
      return h(VueRecipesBench);
    case "zoom":
      return h(VueZoomBench, { recipe: zoomRecipe(query.get("zoom")) });
    default:
      return h(OmbraGallery, {
        items: galleryItems(query),
        morph: parseMorphEngine(query.get("engine")),
        morphFallback: query.get("fallback") === "auto" ? "auto" : "off",
        slow: query.get("slow") === "1",
      });
  }
}

export function mountVueBench(host: HTMLElement, query: URLSearchParams): () => void {
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  // Mounting renders synchronously, so the triggers work as soon as this returns.
  const app = createApp({ render: () => benchFor(query) });

  app.mount(host);

  return () => {
    app.unmount();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
