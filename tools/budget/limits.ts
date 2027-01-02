/**
 * Ceilings the performance checks enforce. The pre-spike proposal was 12 KB gzipped.
 * The gallery and album recipes, including zoom and excluding React, Base UI, and `cn`,
 * measured 26,252 bytes when the first 27 KB ceiling was set. At 27,570 bytes, with captions
 * in, the ceiling moved to 32 KB to leave room for the v0.1 and v1 features that land in the
 * gallery bundle, so the size check fails above 32 KB. Zoom and track arbitration (MAR-22)
 * added 571 bytes. The thumbnail strip's landmark and one-photo rule (MAR-18) added 56,
 * and the natural-size zoom ceiling (MAR-21) 298. `OmbraTitle` saved 6. Image loading (MAR-24)
 * added 740, and holding the pinched slide against a glide that escapes the pin (MAR-180) 70, and fading out a zoomed photo's neighbours
 * (MAR-163) 107. The default grid's gapless masonry placement (MAR-229) added 422, and video
 * items (MAR-63) 1,198, and windowing the slides (MAR-57) 383, and media without a size taking
 * its ratio from the thumbnail (MAR-390) 271, and long jumps and the windowed thumbnail strip
 * (MAR-31) 411, and holding a swipe's photo while a parent that keeps the item in the URL
 * answers (MAR-33) 99. The morph from and to turned thumbnails (MAR-413) added 401, past the
 * 32 KB ceiling, which moved to 33 KB. Mounting the slides near the view before the frame paints
 * (MAR-395) added 22, and the ceiling moved to 34 KB to leave room for the rest of v1. Keeping
 * a swipe the track has not reported yet from a parent's late answer (MAR-461) added 33. Hiding the
 * viewer in print and the gallery's strip on short screens (MAR-392) added 44. Carrying the
 * masonry's tile placement in digit classes rather than inline styles (MAR-593) added 305.
 * Stepping a slow device down to a cheaper morph for the session (MAR-34) added 643, and closing the viewer
 * with a pinch below fit (MAR-597) 485. Warming the viewer's code before the first open, with that
 * open's first frame building less (MAR-599), added 488. Starting the morph from the thumbnail's
 * `object-position` crop (MAR-598) added 622, past the 34 KB ceiling, which moved to 35 KB.
 * Rendering far slides as spacers (MAR-580) added 914,
 * past the 35 KB ceiling, which moved to 36 KB. Arrow keys that pan a zoomed photo (MAR-225) added 221.
 * Keeping the viewer's backdrop inside another dialog (MAR-391) added 13. A video's duration on its
 * tile, a play mark in the strip and preloading by slide type (MAR-78) added 335. The glide after a
 * released pan of a zoomed photo (MAR-226) added 559, past the 36 KB ceiling, which moved to 37 KB.
 * Loading the zoom and pull gestures on first use (MAR-600) took 5,346 bytes out of the up-front
 * chunks, and the ceiling, which now applies to them, came down to 33 KB. Updating the hooks'
 * latest values after render, for the React Compiler lint rules (MAR-590), added 102 up front.
 * A close that waits for a virtualized list to bring its trigger back (MAR-465) added 785 up front.
 * A gallery per payload in one root, with triggers that read only the root's actions (MAR-466),
 * added 486 up front, past the 33 KB ceiling, which moved to 34 KB. Keeping the photo on screen in
 * place while the collection changes around it (MAR-582) added 327. Moving the behaviour into
 * `@useombra/core`, where the zoom and the pull share one loader (MAR-297), saved 90 up front, and moving
 * the open and close driver there, behind an interface any framework can fill, added 513. Telling a glide's
 * own scroll from slides added around it (MAR-702) added 76. The slide track and the page zoom
 * guard followed, and added 66. Moving the viewer's keys, chrome and gesture wiring into the core's
 * `createViewer` (MAR-726) saved 212, and moving `OmbraRoot`'s parts registry and requests into
 * the core's `createGalleryRoot` (MAR-727) 76. Moving the thumbnail strip, photo loading and the
 * controls' focus rule there, for a page with no framework (MAR-728), added 109, and returning focus for
 * a dialog that leaves it alone 6. Swiping and pulling from a video with controls added 27.
 * Flying the image inside a wrapped thumbnail, such as a video's poster, saved 11.
 * Keeping the window still during a glide, and ending one the browser sends back, added 193.
 * Registering `--ombra-pull-live` from the copied root, so a second add does not duplicate the
 * `@property` rule (MAR-595), added 83 up front, past the 34 KB ceiling, which moved to 35 KB.
 * Registering it from `@useombra/web` as well, so the docs web bench interpolates the pull
 * without that rule, added 89 to the custom elements and 64 to the CDN file.
 * Translating the "carousel" and "slide" screen reader descriptions (MAR-825) added 48 to the
 * custom elements and 64 to the CDN file.
 */
export const CORE_GZIP_LIMIT_BYTES = 35 * 1024;

/**
 * Current gzip size of the up-front chunks. Update it, and the reports that quote it, with the
 * core.
 */
export const CORE_GZIP_MEASURED_BYTES = 34_863;

/** Current gzip size of every chunk, the zoom and pull gestures loaded on first use included. */
export const CORE_GZIP_TOTAL_MEASURED_BYTES = 41_486;

/** Current gzip size of the framework-free core alone, with no tree shaking. */
export const CORE_ALONE_GZIP_MEASURED_BYTES = 31_477;

/**
 * Current gzip size of the React layer alone. The core and the layer each compress on their own
 * here, so the two add up to more than the total.
 */
export const REACT_LAYER_GZIP_MEASURED_BYTES = 12_795;

/** Current gzip size of the Svelte layer alone, as Svelte compiles it (MAR-746). */
export const SVELTE_LAYER_GZIP_MEASURED_BYTES = 15_300;

/** Current gzip size of the Vue layer alone, as Vue compiles it (MAR-776). */
export const VUE_LAYER_GZIP_MEASURED_BYTES = 16_044;

/** Current gzip size of the Solid layer alone, as Solid compiles it (MAR-358). */
export const SOLID_LAYER_GZIP_MEASURED_BYTES = 13_929;

/**
 * Current gzip size of the custom elements alone, as a browser loads them (MAR-359). It covers every
 * element, the bento and the mosaic included: `@useombra/web` registers them all.
 */
export const WEB_LAYER_GZIP_MEASURED_BYTES = 16_630;

/**
 * Current gzip size of what a page without a bundler loads from the CDN: the elements with the core,
 * UI SDK and `cn` in one file, and the stylesheet for a page without Tailwind. The version in the
 * script's first line does not count.
 */
export const WEB_CDN_GZIP_MEASURED_BYTES = 106_540;

export const WEB_STYLESHEET_GZIP_MEASURED_BYTES = 8_986;

/**
 * Longest frame the Chromium check allows. Chromium's long-animation-frame entries
 * start at 50 ms, and a CI runner is not a phone. The iPhone bar stays 33 ms. The page's
 * first open is held to the same number in main-thread CPU time (MAR-707).
 */
export const CHROMIUM_FRAME_CEILING_MS = 50;

/** Open, close, and navigation. Matches the proposed interaction budget. */
export const INP_LIMIT_MS = 200;

/** Longest frame during morph, pull, pinch, and pan on an iPhone. */
export const IPHONE_FRAME_LIMIT_MS = 33;

/** WAAPI keyframe names the Chromium check allows. `borderRadius` is the corner and pull-snap exception. */
export const ANIMATED_PROPERTY_NAMES = [
  "--ombra-pull-live",
  "borderRadius",
  "clipPath",
  "opacity",
  "transform",
] as const;
