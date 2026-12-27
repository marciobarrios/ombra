"use client";

/**
 * The examples with no `"use client"` of their own, rendered behind one. As server components,
 * React adds a preload to the page's payload for every photo in them, even the full-size ones
 * in the closed viewer. Next.js then downloads those photos on any page that links here, when
 * it prefetches this one.
 */
export { MinimalLightbox } from "../../examples/minimal-lightbox";

export { SingleImage } from "../../examples/single-image";
