import { boxFromRect, containBox, imageIn, isRendered, screenBox } from "./geometry";
import type { Live } from "./live";
import { STAND_IN_ATTRIBUTE } from "./media-status";
import type { RevealResult } from "./reveal-wait";
import type { Box } from "./types";

/** The full-size media a morph lands on, and its intrinsic size. */
export type MorphMedia = { element: HTMLElement; width: number; height: number };

/** A trigger on the page, and the thumbnail inside it a morph flies from. */
export type MorphTrigger = { element: HTMLElement; media: HTMLElement | null };

/**
 * Where a framework layer keeps its parts, by item ID. Each answers for what is on the page now:
 * the slides, media and zoom surfaces are there only while the viewer is mounted.
 */
export type MorphParts = {
  triggerFor: (itemId: string) => MorphTrigger | null;
  slideFor: (itemId: string) => HTMLElement | null;
  mediaFor: (itemId: string) => MorphMedia | null;
  zoomFor: (itemId: string) => HTMLElement | null;
  /** The slide track, once it has mounted. */
  slides: () => {
    element: HTMLElement;
    scrollTo: (itemId: string, behavior: ScrollBehavior) => void;
  } | null;
  /** Asks the page to bring back an item's trigger. Null when nobody can. */
  revealItem: (itemId: string) => { result: RevealResult } | null;
  /** Asks to open again during a close. False when it was refused. */
  requestOpen: (itemId: string, intent: { reason: "reverse"; speed: number }) => boolean;
  requestClose: () => void;
};

export function opacityOf(element: HTMLElement | null): number {
  return element ? Number.parseFloat(getComputedStyle(element).opacity) : 0;
}

/**
 * Where a photo shows when a close starts. A pinch that shrank it below its fitted size left
 * it there, so the close leaves from the media's box on screen. Otherwise, where it rests.
 */
export function shownBox(media: MorphMedia, frame: HTMLElement): Box {
  const zoom = media.element.closest<HTMLElement>("[data-slot=ombra-zoom]");
  const transform = zoom && frame.contains(zoom) ? getComputedStyle(zoom).transform : "none";

  if (transform !== "none" && new DOMMatrixReadOnly(transform).a < 0.999) {
    return boxFromRect(media.element.getBoundingClientRect());
  }

  return restingBox(media, frame);
}

/**
 * Where a photo rests: its media's own box, so a media the caller sized, placed or
 * transformed is still where the morph lands. A zoomed surface scales the media away from
 * rest, so then this falls back to the largest box of its ratio centred in its frame. Every
 * measurement runs after the viewer has cancelled its own hand-off animations.
 */
export function restingBox(media: MorphMedia, frame: HTMLElement): Box {
  const zoom = media.element.closest<HTMLElement>("[data-slot=ombra-zoom]");

  if (zoom && frame.contains(zoom) && getComputedStyle(zoom).transform !== "none") {
    return containBox(boxFromRect(frame.getBoundingClientRect()), media.width / media.height);
  }

  return boxFromRect(media.element.getBoundingClientRect());
}

/**
 * Paints `src`, a decoded thumbnail, on an image still loading its own source. An image with
 * a `srcset` (Next.js Image always has one) would keep choosing from it, so the set comes
 * off until the browser's own choice has decoded, then goes back, with the image's own `src`.
 */
export function showDecoded(image: HTMLImageElement, src: string) {
  const srcset = image.getAttribute("srcset");
  const sizes = image.getAttribute("sizes");
  const own = image.getAttribute("src");
  const loader = new Image();

  if (srcset !== null) {
    if (sizes !== null) loader.sizes = sizes;

    loader.srcset = srcset;
    image.removeAttribute("srcset");
  }

  if (own !== null) loader.src = own;

  image.setAttribute(STAND_IN_ATTRIBUTE, src);
  image.src = src;

  void loader
    .decode()
    .catch(() => undefined)
    .then(() => {
      image.removeAttribute(STAND_IN_ATTRIBUTE);

      // Something else, such as a render, has set a source since.
      if (image.getAttribute("src") !== src || image.hasAttribute("srcset")) return;

      if (srcset !== null) image.setAttribute("srcset", srcset);

      if (own !== null) image.setAttribute("src", own);
    });
}

/** Finds a photo's parts by its position in the collection, and hides the ones a clone stands in for. */
export function morphPartsAt(
  parts: Live<MorphParts>,
  settings: Live<{ ids: readonly string[]; index: number }>,
) {
  const sizes = new Map<string, { width: number; height: number }>();

  /** The trigger on the page for a photo, which is also its focus target. */
  function triggerAt(itemIndex: number): HTMLElement | null {
    const itemId = settings.current.ids[itemIndex];

    return itemId === undefined ? null : (parts.current.triggerFor(itemId)?.element ?? null);
  }

  /** The thumbnail a photo's morph flies from and lands on. */
  function thumbAt(itemIndex: number): HTMLElement | null {
    const itemId = settings.current.ids[itemIndex];

    return itemId === undefined ? null : (parts.current.triggerFor(itemId)?.media ?? null);
  }

  /**
   * The box a photo's media fits and centres itself in: its parent, or the zoom surface's
   * parent, since zooming scales the surface and never the resting box. In the gallery that
   * is the slide; a slide with a caption gives the media a box of its own.
   */
  function frameAt(itemIndex: number): HTMLElement | null {
    const itemId = settings.current.ids[itemIndex];

    if (itemId === undefined || !parts.current.slideFor(itemId)) return null;

    const media = parts.current.mediaFor(itemId)?.element ?? null;
    const zoom = parts.current.zoomFor(itemId);

    return (zoom && media && zoom.contains(media) ? zoom : media)?.parentElement ?? null;
  }

  /** The media a photo's morph lands on, with its intrinsic size. Only while the viewer is mounted. */
  function mediaAt(itemIndex: number): MorphMedia | null {
    const itemId = settings.current.ids[itemIndex];
    const media = itemId === undefined ? null : parts.current.mediaFor(itemId);

    if (itemId !== undefined && media) {
      sizes.set(itemId, { width: media.width, height: media.height });
    }

    return media;
  }

  /**
   * A photo's intrinsic size. It outlives the media, because a view transition close leaves
   * nothing mounted behind it while the photo is still in flight.
   */
  function sizeAt(itemIndex: number): { width: number; height: number } | null {
    const itemId = settings.current.ids[itemIndex];

    return mediaAt(itemIndex) ?? (itemId === undefined ? null : sizes.get(itemId)) ?? null;
  }

  function heroAt(itemIndex: number): HTMLElement | null {
    return mediaAt(itemIndex)?.element ?? null;
  }

  function cachedSrc(itemIndex: number): string {
    // A thumbnail element can wrap its image, as a video's poster and badge do.
    return imageIn(thumbAt(itemIndex))?.currentSrc || imageIn(heroAt(itemIndex))?.currentSrc || "";
  }

  /** The source the viewer shows for a photo, which is decoded, or the thumbnail's. */
  function shownSrc(itemIndex: number): string {
    const image = imageIn(heroAt(itemIndex));

    if (image?.complete && image.naturalWidth > 0 && image.currentSrc) return image.currentSrc;

    return cachedSrc(itemIndex);
  }

  function showHeroes() {
    for (const itemId of settings.current.ids) {
      const hero = parts.current.mediaFor(itemId)?.element;

      if (hero) hero.style.visibility = "";
    }
  }

  function thumbnailBox(itemIndex: number): Box | null {
    const trigger = triggerAt(itemIndex);
    const thumb = thumbAt(itemIndex);

    if (!thumb || !isRendered(trigger)) return null;

    return screenBox(thumb);
  }

  function hideThumb(itemIndex: number) {
    const thumb = thumbAt(itemIndex);

    if (thumb) thumb.style.visibility = "hidden";
  }

  function showThumb(itemIndex: number) {
    const thumb = thumbAt(itemIndex);

    if (thumb) thumb.style.visibility = "";
  }

  function restoreVisibility() {
    for (const itemIndex of settings.current.ids.keys()) {
      const thumb = thumbAt(itemIndex);

      if (thumb) thumb.style.visibility = "";
    }

    showHeroes();
  }

  /** The current slide's trigger, or the nearest one still on the page if it is gone. */
  function focusTarget(): HTMLElement | null {
    const count = settings.current.ids.length;
    const current = settings.current.index;

    for (let distance = 0; distance < count; distance += 1) {
      for (const candidate of [current - distance, current + distance]) {
        const trigger = candidate >= 0 && candidate < count ? triggerAt(candidate) : null;

        if (isRendered(trigger)) return trigger;
      }
    }

    return null;
  }

  return {
    triggerAt,
    thumbAt,
    frameAt,
    mediaAt,
    sizeAt,
    heroAt,
    cachedSrc,
    shownSrc,
    thumbnailBox,
    hideThumb,
    showThumb,
    restoreVisibility,
    focusTarget,
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
