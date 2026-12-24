import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** A page with the spike's gallery on it, and one with the zoom bench. */
export type Gallery = {
  name: "React" | "vanilla" | "Svelte" | "Vue" | "Solid" | "Web Components";
  pathname: string;
  /** The gallery's page, with a query such as `engine=flip&slow=1`. */
  url: (query?: string) => string;
  /** The zoom bench: every slide zooms, none does, or only the first. */
  zoomUrl: (mode: "all" | "first" | "off") => string;
};

const galleries: readonly Gallery[] = [
  {
    name: "React",
    pathname: "/spike",
    url: (query = "") => `/spike?${query}`,
    zoomUrl: (mode) => `/spike/zoom?zoom=${mode}`,
  },
  // The same gallery in plain DOM on the core (MAR-299), so what passes here needs no React.
  {
    name: "vanilla",
    pathname: "/spike/vanilla",
    url: (query = "") => `/spike/vanilla?${query}`,
    zoomUrl: (mode) => `/spike/vanilla?bench=zoom&zoom=${mode}`,
  },
  // Ombra's Svelte layer (MAR-742).
  {
    name: "Svelte",
    pathname: "/spike/svelte",
    url: (query = "") => `/spike/svelte?${query}`,
    zoomUrl: (mode) => `/spike/svelte?bench=zoom&zoom=${mode}`,
  },
  // Ombra's Vue layer (MAR-772, MAR-773).
  {
    name: "Vue",
    pathname: "/spike/vue",
    url: (query = "") => `/spike/vue?${query}`,
    zoomUrl: (mode) => `/spike/vue?bench=zoom&zoom=${mode}`,
  },
];

const noZoomBench = () => {
  throw new Error("This page has no zoom bench yet.");
};

// Layers with no zoom, controls or captions of their own yet.
const started: readonly Gallery[] = [
  // Ombra's Solid layer (MAR-788).
  {
    name: "Solid",
    pathname: "/spike/solid",
    url: (query = "") => `/spike/solid?${query}`,
    zoomUrl: noZoomBench,
  },
  // Ombra's custom elements (MAR-359).
  {
    name: "Web Components",
    pathname: "/spike/web",
    url: (query = "") => `/spike/web?${query}`,
    zoomUrl: noZoomBench,
  },
];

/**
 * On the pages of the framework layers, which CI leaves out of `chromium-mobile` on a pull request.
 * React and the vanilla page keep every project.
 */
const LAYER_TAG = "@layer";

function describeEach(pages: readonly Gallery[], title: string, tests: (gallery: Gallery) => void) {
  for (const gallery of pages) {
    const tag = gallery.name === "React" || gallery.name === "vanilla" ? [] : [LAYER_TAG];

    test.describe(`${title} (${gallery.name})`, { tag }, () => {
      tests(gallery);
    });
  }
}

/**
 * Waits until a press on the first trigger opens the viewer. The server renders React's triggers,
 * and a click before hydration does nothing. The vanilla page makes its own once they work.
 */
export async function triggersReady(page: Page, { name }: Gallery) {
  await expect
    .poll(() =>
      page.evaluate((react) => {
        const trigger = document.querySelector("[data-slot=ombra-trigger]");

        if (!trigger) return false;

        return !react || Object.keys(trigger).some((key) => key.startsWith("__reactProps"));
      }, name === "React"),
    )
    .toBe(true);
}

/** `test.describe` once for each gallery. The tests go to `gallery.url()`. */
export function describeGalleries(title: string, tests: (gallery: Gallery) => void) {
  describeEach(galleries, title, tests);
}

/** The same with the pages of layers still being built, for the open, close and navigation specs. */
export function describeStartedGalleries(title: string, tests: (gallery: Gallery) => void) {
  describeEach([...galleries, ...started], title, tests);
}
