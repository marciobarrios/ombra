export const MORPH_ENGINES = ["vt", "flip", "fade"] as const;

export type MorphEngine = (typeof MORPH_ENGINES)[number];

/** One file of a video. Browsers play the first source whose `type` they support. */
export type OmbraVideoSource = {
  src: string;
  /** The MIME type, such as "video/webm" or "video/mp4", so a browser skips what it cannot play. */
  type?: string;
};

/** The gallery recipe's photo shape. The root needs only the IDs. */
export type OmbraGalleryItem = {
  id: string;
  alt: string;
  caption: string;
  /** Intrinsic width. With `height`, it reserves the photo's box before the file loads. */
  width?: number;
  /** Intrinsic height. Without both, the viewer measures the photo once it loads. */
  height?: number;
  /**
   * Aspect ratio of the cover-cropped thumbnail, as width over height: "3 / 4" or "0.75". The
   * layouts place tiles by it, so a value they cannot read, such as a `var()`, lays out square.
   */
  frame: string;
  src: string;
  thumbSrc: string;
  srcSet: string;
  /**
   * Makes the item a video. `src`, `thumbSrc` and `srcSet` are then its poster: the grid
   * shows it with a play badge, the morph flies it, and the video plays once the viewer opens.
   */
  video?: readonly OmbraVideoSource[];
  /**
   * A video's length in seconds. The tile shows it in a corner, as `0:07`, and says it in its
   * name. Leave it out to show none: the grid never loads a video to measure it.
   */
  duration?: number;
};

/** A box on screen. With an `angle`, x, y, width and height are the box before it turns. */
export type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Clockwise turn in degrees about the box's centre, as CSS `rotate()`. 0 when left out. */
  angle?: number;
};

/** What a cover fit cuts off each side of a photo, as a share of the photo's width or height. */
export type Crop = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/** One axis of an `object-position`: a share of the free space plus an offset in pixels. */
export type PositionAxis = {
  share: number;
  px: number;
};

/** A computed `object-position`, as `parseObjectPosition` reads it. */
export type ObjectPosition = {
  x: PositionAxis;
  y: PositionAxis;
};

export type FlipPose = {
  transform: string;
  clipPath: string;
};

export type FrameSample = {
  longestMs: number;
  dropped: number;
  frames: number;
  /** Median frame delta: the display's effective refresh interval during the sample. */
  intervalMs: number;
  /** 1-based positions of the dropped frames among `frames - 1` measured frames. */
  droppedAt: number[];
  /** Drops other than the first and last frame: start-up and settle cost sit at the ends, jank in between. */
  midDropped: number;
  /** Raw frame times, so a caller can score the run again against another baseline. */
  deltas: number[];
};

export type MorphKind = "open" | "close";

export function parseMorphEngine(value: string | null | undefined): MorphEngine {
  if (value === "vt" || value === "flip" || value === "fade") return value;

  return "flip";
}

export function motionDuration(baseMs: number, slow: boolean, reduced: boolean): number {
  if (reduced) return 0;

  if (slow) return baseMs * 3;

  return baseMs;
}

// From Ombra 0.2.0, item @ombra/ombra-morph. Upgrade guide: https://www.useombra.dev/docs/upgrading
