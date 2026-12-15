import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

/** A video item: its poster is the thumbnail and the image the morph flies. */
function film(
  name: string,
  details: Pick<OmbraGalleryItem, "id" | "alt" | "caption" | "frame" | "duration">,
) {
  const base = `/videos/${name}`;

  return {
    ...details,
    width: 960,
    height: 408,
    src: `${base}-960.webp`,
    thumbSrc: `${base}-640.webp`,
    srcSet: `${base}-640.webp 640w, ${base}-960.webp 960w`,
    // WebM first: browsers play the first source they support.
    video: [
      { src: `${base}.webm`, type: "video/webm" },
      { src: `${base}.mp4`, type: "video/mp4" },
    ],
  } satisfies OmbraGalleryItem;
}

function photo(file: string, details: Omit<OmbraGalleryItem, "src" | "thumbSrc" | "srcSet">) {
  const base = `/photos/${file}`;

  return {
    ...details,
    src: `${base}-1600.webp`,
    thumbSrc: `${base}-960.webp`,
    srcSet: `${base}-960.webp 960w, ${base}-1600.webp 1600w`,
  } satisfies OmbraGalleryItem;
}

const items: readonly OmbraGalleryItem[] = [
  film("flight", {
    id: "flight",
    alt: "A girl leaps from a ruined wall as a dragon swoops past",
    caption: "Sintel, the chase over the rooftops.",
    frame: "16 / 9",
    duration: 9,
  }),
  photo("02", {
    id: "ridge",
    alt: "Hiker standing on a ridge above a green mountain range",
    caption: "One figure, and a whole weather system of hills.",
    width: 1600,
    height: 1063,
    frame: "1 / 1",
  }),
  film("dunes", {
    id: "dunes",
    alt: "Wind moving over empty desert dunes",
    caption: "Sintel, crossing the desert.",
    frame: "4 / 3",
    duration: 7,
  }),
  photo("03", {
    id: "forest",
    alt: "Sunlit path through a dense green forest",
    caption: "The path bends where the light gets in.",
    width: 1600,
    height: 1066,
    frame: "3 / 4",
  }),
];

export function VideoGallery() {
  return <OmbraGallery items={items} />;
}
