import { parseMorphEngine } from "@useombra/core/types";
import { flushSync, mount, unmount } from "svelte";

import { photos, spikePhotos } from "../photos";
import SvelteGallery from "./svelte-gallery.svelte";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

export function mountSvelteBench(host: HTMLElement, query: URLSearchParams): () => void {
  const count = Number(query.get("photos"));
  const counted = Number.isInteger(count) && count >= 1 && count <= 5000;
  const rtl = query.get("dir") === "rtl";

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  const gallery = mount(SvelteGallery, {
    target: host,
    props: {
      items: counted ? spikePhotos(count) : photos,
      morph: parseMorphEngine(query.get("engine")),
      morphFallback: query.get("fallback") === "auto" ? "auto" : "off",
      slow: query.get("slow") === "1",
    },
  });

  // The triggers work as soon as they are on the page.
  flushSync();

  return () => {
    void unmount(gallery);

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}
