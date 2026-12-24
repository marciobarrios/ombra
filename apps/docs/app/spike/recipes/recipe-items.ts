import { photos } from "../photos";
import type { SpikePhoto } from "../photos";

const base = "/videos/flight";

/** The docs' video example, with a duration for its tile. */
const flight: SpikePhoto = {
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
  duration: 7,
};

/** A video, then a photo. */
export const videoItems: readonly SpikePhoto[] = [flight, ...photos.slice(1, 2)];

/** What each recipe shows, the same on the React, Svelte and Vue benches (MAR-744). */
export const recipeItems = {
  masonry: [...photos.slice(0, 3), flight, ...photos.slice(3, 8)],
  squares: photos.slice(0, 8),
  bento: photos.slice(0, 8),
  mosaic: photos.slice(0, 10),
} as const;

/** Fewer than the mosaic has, so its last tile counts the rest. */
export const MOSAIC_MAX = 9;

// The `<picture>` offers each photo's WebP set; the image keeps the 1600px file.
export const album = photos.slice(0, 5).map((photo) => ({
  id: photo.id,
  alt: photo.alt,
  caption: photo.caption,
  width: photo.width,
  height: photo.height,
  src: photo.src,
  sources: [{ srcSet: photo.srcSet, type: "image/webp" }],
}));
