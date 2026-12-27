import type { OmbraGalleryItem } from "@useombra/core/types";
import { formatDuration } from "@useombra/core/video-playback";
import { cn } from "cn";

import { create, setAttributes } from "./attributes";
import { ENGLISH } from "./labels";
import { PLAY_MARK, elementFrom } from "./recipe-html";

const TILE =
  "group/tile relative block min-w-0 overflow-hidden rounded-[6px] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

// Where a pointer can hover, the badge fades and grows in on hover and on keyboard focus. On touch it
// always shows, so the tile still reads as a video. Reduced motion keeps the fade.
const POSTER = `<span class="block h-full w-full rounded-[inherit]">
  <span data-slot="ombra-play-badge" aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center justify-center">
    <span class="flex size-11 scale-90 items-center justify-center rounded-full bg-white/90 text-neutral-900 opacity-0 shadow-[0_4px_12px_rgb(0_0_0/0.25)] ring-1 ring-black/5 backdrop-blur-md transition-[opacity,scale] duration-200 ease-out group-hover/tile:scale-100 group-hover/tile:opacity-100 group-focus-visible/tile:scale-100 group-focus-visible/tile:opacity-100 motion-reduce:scale-100 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100">
      <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">${PLAY_MARK}</svg>
    </span>
  </span>
</span>`;

export type GalleryTileOptions = {
  /** The thumbnail's `sizes`, for the tile's width in the layout. */
  sizes?: string | undefined;
  /** Classes for the button, such as its place in the layout. */
  className?: string | undefined;
  /** The button's name, instead of the photo's `alt`. A video's duration follows it. */
  label?: string | undefined;
};

export type GalleryTile = {
  /** What a layout puts on the page. */
  element: HTMLElement;
  /** The button inside it, for what a layout draws over the photo. */
  button: HTMLButtonElement;
  /** Shows another item, or the same one anew. The elements stay. */
  update: (item: OmbraGalleryItem, options?: GalleryTileOptions) => void;
};

/**
 * One trigger of a layout inside `<ombra-gallery>`: a button holding the item's cover-cropped
 * thumbnail, named by its `alt`. A video item's tile adds a play badge, and its `duration` in a
 * corner when it has one, and says it plays the video and, with the same text, for how long.
 */
export function createGalleryTile(
  first: OmbraGalleryItem,
  options?: GalleryTileOptions,
): GalleryTile {
  const element = create("ombra-trigger", { "item-id": first.id });
  const button = create("button", { type: "button" });
  const image = create("img", { class: "h-full w-full rounded-[inherit] object-cover" });
  let poster: HTMLElement | null = null;
  let duration: HTMLElement | null = null;

  /** A video's poster and badge share a box, so the morph hides both while it flies. */
  const showPoster = (clock: string | null) => {
    poster ??= elementFrom(POSTER);

    if (image.parentNode !== poster) poster.prepend(image);

    if (poster.parentNode !== button) button.prepend(poster);

    if (clock === null) {
      duration?.remove();

      return;
    }

    duration ??= create("span", {
      "data-slot": "ombra-video-duration",
      class:
        "pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-white tabular-nums backdrop-blur-sm",
    });
    duration.textContent = clock;

    if (duration.parentNode !== poster) poster.append(duration);
  };

  const showPhoto = () => {
    if (image.parentNode !== button) button.prepend(image);

    poster?.remove();
  };

  const update: GalleryTile["update"] = (
    item,
    { sizes = "(min-width: 768px) 30vw, 50vw", className, label } = {},
  ) => {
    const clock = item.video && item.duration !== undefined ? formatDuration(item.duration) : null;
    const base = label ?? (item.video ? ENGLISH.playVideo(item.alt) : null);

    if (item.video) showPoster(clock);
    else showPhoto();

    // `sizes` and `srcset` come first: Safari picks a file as soon as it has a `src`.
    setAttributes(image, {
      sizes,
      srcset: item.srcSet,
      src: item.thumbSrc,
      alt: item.alt,
      width: item.width ?? null,
      height: item.height ?? null,
    });
    setAttributes(button, {
      class: cn(TILE, className),
      // The visible duration is part of the name, even a caller's, so a voice command that reads it
      // still works.
      "aria-label": clock && base ? `${base}, ${clock}` : base,
    });
    setAttributes(element, { "item-id": item.id, media: item.video ? ":scope > span" : null });
  };

  element.append(button);
  update(first, options);

  return { element, button, update };
}
