import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** A page with the spike's gallery on it, and one with the zoom bench. */
export type Gallery = {
  name: "React" | "vanilla" | "Svelte" | "Vue";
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
];

// Ombra's Svelte layer (MAR-742). It has no zoom, controls or captions of its own yet (MAR-743).
const svelte: Gallery = {
  name: "Svelte",
  pathname: "/spike/svelte",
  url: (query = "") => `/spike/svelte?${query}`,
  zoomUrl: () => {
    throw new Error("The Svelte page has no zoom bench yet.");
  },
};

// Ombra's Vue layer (MAR-772), with the same parts as the Svelte one so far (MAR-773).
const vue: Gallery = {
  name: "Vue",
  pathname: "/spike/vue",
  url: (query = "") => `/spike/vue?${query}`,
  zoomUrl: () => {
    throw new Error("The Vue page has no zoom bench yet.");
  },
};

function describeEach(pages: readonly Gallery[], title: string, tests: (gallery: Gallery) => void) {
  for (const gallery of pages) {
    test.describe(`${title} (${gallery.name})`, () => {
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

/** The same with the Svelte and Vue pages too, for the open, close and navigation specs. */
export function describeGalleriesAndLayers(title: string, tests: (gallery: Gallery) => void) {
  describeEach([...galleries, svelte, vue], title, tests);
}
