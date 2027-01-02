import { setAttributes } from "./attributes";

/** The text `<ombra-gallery>` and `<ombra-album>` write themselves. A recipe uses the ones it needs. */
export type OmbraLabels = {
  close: string;
  previous: string;
  next: string;
  zoomIn: string;
  zoomOut: string;
  zoomReset: string;
  /** Names the gallery's track of slides. The album's takes its `name`. */
  slides: string;
  /** What a screen reader calls the track. */
  carousel: string;
  /** What a screen reader calls each photo's slide. */
  slide: string;
  thumbnails: string;
  /** Names the viewer while the photo has no `alt` and no caption. */
  untitled: string;
  /** Shown in place of a photo that fails to load. */
  failed: string;
  /** Where a slide is among the others. The album also shows it. */
  position: (position: number, count: number) => string;
  /** What a screen reader says as a slide comes to rest. The gallery's caption follows it. */
  announcement: (position: number, count: number, video: boolean) => string;
  /** Names a video's thumbnail in the strip. */
  video: (alt: string) => string;
  /** Names a video's tile, which plays it. */
  playVideo: (alt: string) => string;
  /** How many photos an album has, on its cover. */
  photos: (count: number) => string;
};

export const ENGLISH: OmbraLabels = {
  close: "Close",
  previous: "Previous photo",
  next: "Next photo",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  zoomReset: "Reset zoom",
  slides: "Photographs",
  carousel: "carousel",
  slide: "slide",
  thumbnails: "Thumbnails",
  untitled: "Photo",
  failed: "This photo could not load.",
  position: (position, count) => `${position} of ${count}`,
  announcement: (position, count, video) => `${video ? "Video" : "Image"} ${position} of ${count}`,
  video: (alt) => `Video: ${alt}`,
  playVideo: (alt) => `Play video: ${alt}`,
  photos: (count) => `${count} photos`,
};

const CONTROLS = [
  ["ombra-close", "close"],
  ["ombra-previous", "previous"],
  ["ombra-next", "next"],
  ["ombra-zoom-in", "zoomIn"],
  ["ombra-zoom-out", "zoomOut"],
  ["ombra-zoom-reset", "zoomReset"],
] as const;

/** Names the buttons of a recipe's viewer. */
export function nameControls(viewer: ParentNode, labels: OmbraLabels) {
  for (const [tag, label] of CONTROLS) {
    const button = viewer.querySelector(`${tag} button`);

    if (button) setAttributes(button, { "aria-label": labels[label] });
  }
}
