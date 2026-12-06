import { photos } from "./photos";
import type { Photo } from "./photos";

/** The same file naming as `photos.ts`. */
function photo(file: string, details: Omit<Photo, "src" | "thumbSrc" | "srcSet">): Photo {
  const base = `/photos/${file}`;

  return {
    ...details,
    src: `${base}-1600.webp`,
    thumbSrc: `${base}-960.webp`,
    srcSet: `${base}-960.webp 960w, ${base}-1600.webp 1600w`,
  };
}

/** The four photos from `photos.ts` and eight more. The road and the falls are portrait. */
export const landscapes: readonly Photo[] = [
  ...photos,
  photo("05", {
    id: "boats",
    alt: "Rowboats on a turquoise alpine lake",
    caption: "The water is doing most of the talking.",
    width: 1600,
    height: 1067,
  }),
  photo("06", {
    id: "falls",
    alt: "Tall waterfall with a footbridge across the gorge",
    caption: "A thin bridge in a very tall place.",
    width: 1600,
    height: 2400,
  }),
  photo("07", {
    id: "night",
    alt: "Snowy peaks under the Milky Way",
    caption: "Night, and the ridge still holding snow.",
    width: 1600,
    height: 1068,
  }),
  photo("08", {
    id: "valley",
    alt: "Forested valley leading to snow-covered mountains",
    caption: "Spruce in front, weather on the summits.",
    width: 1600,
    height: 1067,
  }),
  photo("09", {
    id: "shore",
    alt: "Purple dusk over a rocky shoreline",
    caption: "The last warm light stays on the water.",
    width: 1600,
    height: 1067,
  }),
  photo("10", {
    id: "fog",
    alt: "Pine forest disappearing into fog",
    caption: "The trees keep going after the fog starts.",
    width: 1600,
    height: 1067,
  }),
  photo("11", {
    id: "dock",
    alt: "Wooden boats tied beside a cabin on a mountain lake",
    caption: "Boats waiting, mountains not.",
    width: 1600,
    height: 1067,
  }),
  photo("12", {
    id: "meadow",
    alt: "Granite cliff rising over a sunlit meadow",
    caption: "The wall, and the grass in front of it.",
    width: 1600,
    height: 1067,
  }),
];
