import type { Box, Crop, FlipPose, ObjectPosition, PositionAxis } from "./types";

export function boxFromRect(rect: Pick<DOMRect, "x" | "y" | "width" | "height">): Box {
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  };
}

// A turn smaller than this shows no pixel, so the box is read as upright, exactly as before.
const UPRIGHT_DEGREES = 0.01;

/** `angle` in degrees, from -180 to 180. */
function normalizeAngle(angle: number): number {
  return angle - 360 * Math.round(angle / 360);
}

/** The clockwise turn of a 2D transform matrix, in degrees. */
export function matrixAngle(matrix: { a: number; b: number }): number {
  return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
}

/**
 * A pose's transform: moved, then turned and scaled about the centre. The turn sits between
 * the two, so a crop and corners in the scaled box stay in the photo's own frame. An upright
 * pose leaves the turn out.
 */
export function placement(
  x: number,
  y: number,
  angle: number | undefined,
  scale: number | string,
): string {
  const turn =
    angle !== undefined && Math.abs(angle) >= UPRIGHT_DEGREES ? ` rotate(${angle}deg)` : "";

  return `translate(${x}px, ${y}px)${turn} scale(${scale})`;
}

/**
 * The degrees in a computed CSS `rotate` value, such as "4deg" or "none". Browsers give it in
 * degrees and drop a z axis, so an axis left in it turns the box out of the screen's plane.
 */
export function rotateAngle(value: string): number {
  const parts = value.split(" ");

  if (parts.length > 1 && parts[0] !== "z" && !value.startsWith("0 0 1 ")) return 0;

  return Number.parseFloat(parts.at(-1) ?? "") || 0;
}

/**
 * How far an element is turned on screen: the turns in its own `transform` and `rotate` and
 * in every ancestor's, added up. Scale and skew are not read.
 */
export function turnOf(element: Element): number {
  let angle = 0;

  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);

    if (style.transform && style.transform !== "none") {
      angle += matrixAngle(new DOMMatrixReadOnly(style.transform));
    }

    if (style.rotate) angle += rotateAngle(style.rotate);
  }

  return normalizeAngle(angle);
}

/**
 * The upright box of a `width` by `height` layout box turned by `angle`, whose bounding rect is
 * `rect`. It shares the rect's centre and is scaled to fill it, so a scale on the way, such as
 * a hover zoom, grows it as it grows the rect.
 */
export function turnedBox(
  rect: Pick<DOMRect, "x" | "y" | "width" | "height">,
  width: number,
  height: number,
  angle: number,
): Box {
  const radians = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const span = width * cos + height * sin;
  const scale = span > 0 ? rect.width / span : 1;
  const turnedWidth = width * scale;
  const turnedHeight = height * scale;

  return {
    x: rect.x + rect.width / 2 - turnedWidth / 2,
    y: rect.y + rect.height / 2 - turnedHeight / 2,
    width: turnedWidth,
    height: turnedHeight,
    angle,
  };
}

/**
 * Where an element shows on screen. A turned element, or one in a turned ancestor, has a
 * bounding rect larger than itself, so it gives its upright box centred where it shows,
 * with the turn as `angle`. The morph flies from and lands on that box. A caller measuring
 * every frame passes the `angle` it read once, since a scroll or resize does not turn it.
 */
export function screenBox(element: HTMLElement, angle = turnOf(element)): Box {
  const rect = element.getBoundingClientRect();

  if (Math.abs(angle) < UPRIGHT_DEGREES) return boxFromRect(rect);

  return turnedBox(rect, element.offsetWidth, element.offsetHeight, angle);
}

export function containBox(frame: Box, aspect: number): Box {
  if (frame.width <= 0 || frame.height <= 0 || aspect <= 0) return frame;

  const frameAspect = frame.width / frame.height;

  if (aspect > frameAspect) {
    const width = frame.width;
    const height = width / aspect;

    return {
      x: frame.x,
      y: frame.y + (frame.height - height) / 2,
      width,
      height,
    };
  }

  const height = frame.height;
  const width = height * aspect;

  return {
    x: frame.x + (frame.width - width) / 2,
    y: frame.y,
    width,
    height,
  };
}

export const NO_CROP: Crop = { top: 0, right: 0, bottom: 0, left: 0 };

export const CENTERED: ObjectPosition = {
  x: { share: 0.5, px: 0 },
  y: { share: 0.5, px: 0 },
};

/** One axis of a computed `object-position`: a percentage, a length, or a `calc()` of both. */
function parseAxis(token: string): PositionAxis {
  const axis: PositionAxis = { share: 0, px: 0 };

  // Without spaces, `calc(50% - 20px)` reads as `50%` and `-20px`.
  for (const [, digits, unit] of token
    .replace(/\s/g, "")
    .matchAll(/([+-]?[\d.]+(?:e[+-]?\d+)?)(%|px)/gi)) {
    if (unit === "%") axis.share += Number(digits) / 100;
    else axis.px += Number(digits);
  }

  return axis;
}

/**
 * A computed `object-position` as a share of each axis's free space plus pixels. Browsers
 * compute keywords and edge offsets, such as `right 10px bottom`, to two length-percentages,
 * such as `calc(100% - 10px) 100%`.
 */
export function parseObjectPosition(value: string): ObjectPosition {
  const [x, y] = value.match(/calc\([^)]*\)|\S+/g) ?? [];

  return x && y ? { x: parseAxis(x), y: parseAxis(y) } : CENTERED;
}

/** The `object-position` an image in `element` is drawn at, read from its computed style. */
export function objectPositionOf(element: HTMLElement | null): ObjectPosition {
  const image = imageIn(element);

  return image ? parseObjectPosition(getComputedStyle(image).objectPosition) : CENTERED;
}

/**
 * What one axis of a cover fit cuts off before and after the frame, as shares of the photo.
 * `size` is the photo drawn at the cover's scale. An offset that moves the photo off the frame's
 * edge leaves a gap there, as a negative share, as the thumbnail shows it.
 */
function cropAxis(size: number, frame: number, position: PositionAxis): [number, number] {
  const before = -((frame - size) * position.share + position.px) / size;

  return [before, 1 - frame / size - before];
}

/** The shares of the photo that `object-fit: cover` at `position` cuts off a frame's sides. */
export function coverCrop(
  image: Pick<Box, "width" | "height">,
  frame: Pick<Box, "width" | "height">,
  position: ObjectPosition = CENTERED,
): Crop {
  if (image.width <= 0 || image.height <= 0 || frame.width <= 0 || frame.height <= 0) {
    return NO_CROP;
  }

  const scale = Math.max(frame.width / image.width, frame.height / image.height);
  const [left, right] = cropAxis(image.width * scale, frame.width, position.x);
  const [top, bottom] = cropAxis(image.height * scale, frame.height, position.y);

  return { top, right, bottom, left };
}

export function clipInset(crop: Crop, radius = 6): string {
  const sides = [crop.top, crop.right, crop.bottom, crop.left].map((side) => `${side * 100}%`);

  return `inset(${sides.join(" ")} round ${radius}px)`;
}

export const RESTING_POSE: FlipPose = {
  transform: "translate(0px, 0px) scale(1)",
  clipPath: clipInset(NO_CROP),
};

/**
 * Where a crop's visible centre sits from the centre of a `home`-sized photo, once the photo
 * turns by `angle` degrees and scales by `scale` about its centre. Zero for a centred crop.
 */
export function cropShift(crop: Crop, home: Pick<Box, "width" | "height">, angle = 0, scale = 1) {
  const x = (home.width * (crop.left - crop.right)) / 2;
  const y = (home.height * (crop.top - crop.bottom)) / 2;
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians) * scale;
  const sin = Math.sin(radians) * scale;

  return { x: cos * x - sin * y, y: sin * x + cos * y };
}

/**
 * Pose that places the visible (cropped) region of a home-sized image onto `target`.
 * `home` is the untransformed fixed box of the full image. The photo turns and scales about
 * its centre, so an off-centre crop moves the translate by its offset, turned and scaled.
 */
export function poseBetween(target: Box, home: Box, crop: Crop): FlipPose {
  const visibleWidth = home.width * (1 - crop.left - crop.right);

  if (visibleWidth <= 0 || home.height <= 0 || target.width <= 0) return RESTING_POSE;

  const scale = target.width / visibleWidth;
  const shift = cropShift(crop, home, target.angle, scale);
  const dx = target.x + target.width / 2 - (home.x + home.width / 2) - shift.x;
  const dy = target.y + target.height / 2 - (home.y + home.height / 2) - shift.y;

  return {
    transform: placement(dx, dy, target.angle, scale),
    // Keep the visible corner at 6px after the flight's scale is applied.
    clipPath: clipInset(crop, 6 / scale),
  };
}

/** The full image box whose cover crop is `box`. */
export function uncropBox(box: Box, crop: Crop): Box {
  const width = box.width / (1 - crop.left - crop.right);
  const height = box.height / (1 - crop.top - crop.bottom);

  return {
    x: box.x - width * crop.left,
    y: box.y - height * crop.top,
    width,
    height,
  };
}

/**
 * The largest difference in center, width, or height between two boxes, or in how far a
 * difference in their angles moves a corner.
 */
export function boxDistance(a: Box, b: Box): number {
  const dx = a.x + a.width / 2 - (b.x + b.width / 2);
  const dy = a.y + a.height / 2 - (b.y + b.height / 2);
  const turn = (Math.abs(normalizeAngle((a.angle ?? 0) - (b.angle ?? 0))) * Math.PI) / 180;
  const corner = Math.hypot(Math.max(a.width, b.width), Math.max(a.height, b.height)) / 2;

  return Math.max(
    Math.hypot(dx, dy),
    Math.abs(a.width - b.width),
    Math.abs(a.height - b.height),
    turn * corner,
  );
}

export function boxContains(box: Box, x: number, y: number): boolean {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** The image inside a media part: the part itself when it is an `<img>`, or its first `<img>`. */
export function imageIn(media: HTMLElement | null): HTMLImageElement | null {
  if (!media) return null;

  if (media instanceof HTMLImageElement) return media;

  return media.querySelector("img");
}

/** Whether an element is in the document and laid out, so it has a box to morph to. */
export function isRendered(element: HTMLElement | null | undefined): element is HTMLElement {
  return Boolean(element?.isConnected && element.getClientRects().length > 0);
}

function clipsOverflow(style: CSSStyleDeclaration): boolean {
  return style.overflowX !== "visible" || style.overflowY !== "visible";
}

/**
 * The part of an element's box that is not clipped by an ancestor with overflow
 * other than visible, and, when `viewport` is set, by the layout viewport.
 */
function unclippedBox(element: HTMLElement, viewport: boolean): Box | null {
  const rect = element.getBoundingClientRect();
  let left = rect.left;
  let top = rect.top;
  let right = rect.right;
  let bottom = rect.bottom;

  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.body || parent === document.documentElement) break;

    const style = getComputedStyle(parent);

    if (clipsOverflow(style)) {
      const clip = parent.getBoundingClientRect();

      left = Math.max(left, clip.left);
      top = Math.max(top, clip.top);
      right = Math.min(right, clip.right);
      bottom = Math.min(bottom, clip.bottom);
    }

    // Ancestors of a fixed box do not clip it.
    if (style.position === "fixed") break;
  }

  if (viewport) {
    left = Math.max(left, 0);
    top = Math.max(top, 0);
    right = Math.min(right, window.innerWidth);
    bottom = Math.min(bottom, window.innerHeight);
  }

  if (right <= left || bottom <= top) return null;

  return { x: left, y: top, width: right - left, height: bottom - top };
}

function mostlyShown(element: HTMLElement, viewport: boolean): boolean {
  if (!isRendered(element)) return false;

  const rect = element.getBoundingClientRect();

  if (rect.width <= 0 || rect.height <= 0) return false;

  const visible = unclippedBox(element, viewport);

  if (!visible) return false;

  return visible.width >= rect.width * 0.55 && visible.height >= rect.height * 0.55;
}

/** At least 55% of each side is on screen and not clipped by a scroll container. */
export function mostlyVisible(element: HTMLElement): boolean {
  return mostlyShown(element, true);
}

/**
 * At least 55% of each side is not clipped by a scroll container. The viewport
 * does not count: a photo opening from a thumbnail half off screen still flies
 * from the right place, but one cut by a carousel's edge would show its hidden part.
 */
export function mostlyUnclipped(element: HTMLElement): boolean {
  return mostlyShown(element, false);
}

export function revealElement(element: HTMLElement): "ready" | "hidden" {
  // Scrolling towards an element with no box would move the page for nothing.
  if (!isRendered(element)) return "hidden";

  if (mostlyVisible(element)) return "ready";

  element.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });

  if (mostlyVisible(element)) return "ready";

  const rect = element.getBoundingClientRect();
  const delta = rect.top + rect.height / 2 - window.innerHeight / 2;

  window.scrollBy({ top: delta, left: 0, behavior: "auto" });

  if (mostlyVisible(element)) return "ready";

  return "hidden";
}

type NearestSlide = {
  /** The slide element, or null with no slides. */
  slide: HTMLElement | null;
  /** Pixels between the slide's centre and the track's. Infinite with no slides. */
  distance: number;
  /** The track's centre minus the slide's, in pixels left to right. */
  offset: number;
  /** The slide's width on screen, scaled like `offset`. */
  width: number;
};

/** The slide nearest the track's centre, and how far its centre is from it. */
export function nearestSlide(track: HTMLElement): NearestSlide {
  const slides = track.querySelectorAll<HTMLElement>("[data-slot=ombra-slide]");
  const trackRect = track.getBoundingClientRect();
  const midpoint = trackRect.left + trackRect.width / 2;
  let bestSlide: HTMLElement | null = null;
  let bestOffset = 0;
  let bestWidth = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const slide of slides) {
    const rect = slide.getBoundingClientRect();
    const offset = midpoint - (rect.left + rect.width / 2);
    const distance = Math.abs(offset);

    if (distance < bestDistance) {
      bestDistance = distance;
      bestSlide = slide;
      bestOffset = offset;
      bestWidth = rect.width;
    }
  }

  return { slide: bestSlide, distance: bestDistance, offset: bestOffset, width: bestWidth };
}

/**
 * Whether a slide sits in the track's centre. A finger that catches a fling holds the
 * track between two slides with no scroll events, so a quiet track is not enough.
 */
export function restsOnSlide(track: HTMLElement, tolerance = 2): boolean {
  const { distance } = nearestSlide(track);

  return !Number.isFinite(distance) || distance <= tolerance;
}

// From Ombra 0.2.0, item @ombra/ombra-morph. Upgrade guide: https://www.useombra.dev/docs/upgrading
