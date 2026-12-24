import { parseMorphEngine } from "@useombra/core/types";
import { createApp, h } from "vue";

import { photos, spikePhotos } from "../photos";
import VueGallery from "./vue-gallery.vue";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

export function mountVueBench(host: HTMLElement, query: URLSearchParams): () => void {
  const count = Number(query.get("photos"));
  const counted = Number.isInteger(count) && count >= 1 && count <= 5000;
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  // Mounting renders synchronously, so the triggers work as soon as this returns.
  const app = createApp({
    render: () =>
      h(VueGallery, {
        items: counted ? spikePhotos(count) : photos,
        morph: parseMorphEngine(query.get("engine")),
        morphFallback: query.get("fallback") === "auto" ? "auto" : "off",
        slow: query.get("slow") === "1",
      }),
  });

  app.mount(host);

  return () => {
    app.unmount();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
