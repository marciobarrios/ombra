import type { OmbraGalleryItem } from "@useombra/core/types";

export const photos = [
  {
    // Stable identity: triggers, slides and thumbnails find each other by it.
    id: "ridge",
    alt: "Hiker standing on a ridge above a green mountain range",
    caption: "One figure, and a whole weather system of hills.",
    // The image's intrinsic size, so the viewer can fit it before it loads.
    width: 1600,
    height: 1063,
    // The thumbnail's shape in the grid.
    frame: "3 / 2",
    src: "/photos/02-1600.webp",
    thumbSrc: "/photos/02-960.webp",
    srcSet: "/photos/02-960.webp 960w, /photos/02-1600.webp 1600w",
  },
  {
    id: "forest",
    alt: "Sunlit path through a dense green forest",
    caption: "The path bends where the light gets in.",
    width: 1600,
    height: 1066,
    frame: "3 / 2",
    src: "/photos/03-1600.webp",
    thumbSrc: "/photos/03-960.webp",
    srcSet: "/photos/03-960.webp 960w, /photos/03-1600.webp 1600w",
  },
  {
    id: "cliffs",
    alt: "Green cliffs and a winding road under a breaking sky",
    caption: "Cloud on the cliff, road in the grass.",
    width: 1600,
    height: 953,
    frame: "5 / 3",
    src: "/photos/04-1600.webp",
    thumbSrc: "/photos/04-960.webp",
    srcSet: "/photos/04-960.webp 960w, /photos/04-1600.webp 1600w",
  },
] satisfies readonly OmbraGalleryItem[];
