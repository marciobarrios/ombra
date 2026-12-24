import { parseMorphEngine } from "@useombra/core/types";
import { flushSync, mount, unmount } from "svelte";

import { photos, spikePhotos } from "../photos";
import type { SpikePhoto } from "../photos";
import { spikeRecipe, zoomRecipe } from "../vanilla/recipe";
import SvelteGallery from "./svelte-gallery.svelte";
import SvelteRootHarness from "./svelte-root-harness.svelte";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_[data-slot=ombra-trigger]:nth-child(odd)]:-rotate-4 [&_[data-slot=ombra-trigger]:nth-child(even)]:[transform:rotate(3deg)]";

/** The first two items of the docs' video example: a video, then a photo. */
function videoItems(): readonly SpikePhoto[] {
  const base = "/videos/flight";

  return [
    {
      id: "flight",
      alt: "A girl leaps from a ruined wall as a dragon swoops past",
      caption: "Sintel, the chase over the rooftops.",
      width: 960,
      height: 408,
      frame: "16 / 9",
      src: `${base}-960.webp`,
      thumbSrc: `${base}-640.webp`,
      srcSet: `${base}-640.webp 640w, ${base}-960.webp 960w`,
      video: [
        { src: `${base}.webm`, type: "video/webm" },
        { src: `${base}.mp4`, type: "video/mp4" },
      ],
    },
    ...photos.slice(1, 2),
  ];
}

function recipeFor(query: URLSearchParams) {
  const count = Number(query.get("photos"));

  switch (query.get("bench")) {
    case "zoom":
      return zoomRecipe(query.get("zoom"));
    case "video":
      return spikeRecipe(videoItems());
    default:
      return spikeRecipe(
        Number.isInteger(count) && count >= 1 && count <= 5000 ? spikePhotos(count) : photos,
      );
  }
}

function mountBench(target: HTMLElement, query: URLSearchParams) {
  if (query.get("bench") === "root") return mount(SvelteRootHarness, { target });

  return mount(SvelteGallery, {
    target,
    props: {
      recipe: recipeFor(query),
      morph: parseMorphEngine(query.get("engine")),
      morphFallback: query.get("fallback") === "auto" ? "auto" : "off",
      slow: query.get("slow") === "1",
    },
  });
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
