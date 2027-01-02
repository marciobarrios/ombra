import { loadAhead } from "@useombra/core/load-window";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";

import { create, setAttributes } from "./attributes";
import { ENGLISH, nameControls } from "./labels";
import type { OmbraLabels } from "./labels";
import { OmbraRootElement, takeEarly } from "./ombra-root";
import type { OmbraSlidesElement } from "./ombra-slides";
import {
  CLOSE_ICON,
  NEXT_ICON,
  PLAY_MARK,
  PREVIOUS_ICON,
  contentFrom,
  control,
  elementFrom,
  icon,
  withFallback,
} from "./recipe-html";

const RESET_ICON = `<svg viewBox="0 0 20 20" class="size-5" aria-hidden="true"><rect x="5" y="5" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /></svg>`;

const arrow = (tag: string, content: string, classes: string) => `
  <ombra-chrome class="pointer-events-none absolute inset-y-0 flex items-center ${classes}">
    <div data-slot="ombra-nav" class="flex">
      ${control(tag, content, "pointer-events-auto bg-(--ombra-surface)/40")}
    </div>
  </ombra-chrome>`;

const VIEWER = `
<ombra-portal>
  <template>
    <ombra-backdrop></ombra-backdrop>
    <ombra-content data-slot="ombra-viewer">
      <ombra-title class="sr-only"></ombra-title>
      <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
        <ombra-chrome>
          <header class="flex touch-none flex-col gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 flex-col items-start gap-2">
                <ombra-counter class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"></ombra-counter>
              </div>
              <div class="flex items-center gap-1">
                ${control("ombra-zoom-out", icon("M4 10 H16"))}
                ${control("ombra-zoom-reset", RESET_ICON)}
                ${control("ombra-zoom-in", icon("M10 4 V16 M4 10 H16"))}
                ${control("ombra-close", CLOSE_ICON)}
              </div>
            </div>
          </header>
        </ombra-chrome>
        <div class="relative min-h-0 min-w-0 flex-1">
          <ombra-slides><template></template></ombra-slides>
          ${arrow("ombra-previous", PREVIOUS_ICON, "start-0 ps-[max(0.5rem,env(safe-area-inset-left))] rtl:ps-[max(0.5rem,env(safe-area-inset-right))]")}
          ${arrow("ombra-next", NEXT_ICON, "end-0 pe-[max(0.5rem,env(safe-area-inset-right))] rtl:pe-[max(0.5rem,env(safe-area-inset-left))]")}
        </div>
        <ombra-chrome>
          <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
            <ombra-caption class="mb-3 [@media(max-height:30rem)]:mb-0"></ombra-caption>
            <!-- A short landscape phone needs the height for the photo; the arrows still navigate. -->
            <ombra-thumbnails class="[@media(max-height:30rem)]:hidden"><template></template></ombra-thumbnails>
          </footer>
        </ombra-chrome>
      </div>
    </ombra-content>
  </template>
</ombra-portal>`;

const MEDIA = `
<ombra-media class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5">
  <img data-slot="ombra-image" data-active="false" sizes="100vw" alt="" draggable="false" class="rounded-[inherit] group-data-[status=error]/media:opacity-0">
</ombra-media>`;

const THUMBNAIL = `
<ombra-thumbnail>
  <button type="button" class="relative">
    <img alt="" class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10">
  </button>
</ombra-thumbnail>`;

// A small play mark, so a video reads as one at a glance.
const VIDEO_MARKER = `
<span data-slot="ombra-video-marker" aria-hidden="true" class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white">
  <svg viewBox="0 0 24 24" class="size-2.5" aria-hidden="true">${PLAY_MARK}</svg>
</span>`;

/** One item's slide. It starts on the thumbnail. */
function slideFor(item: OmbraGalleryItem, labels: OmbraLabels): HTMLElement {
  const slide = create("ombra-slide", {
    "item-id": item.id,
    "aria-roledescription": labels.slide,
  });

  const media = withFallback(elementFrom(MEDIA), labels.failed);
  const size = { width: item.width ?? null, height: item.height ?? null };

  setAttributes(media, size);

  const image = media.querySelector("img");

  if (image) setAttributes(image, { ...size, src: item.thumbSrc });

  if (!item.video) {
    const zoom = create("ombra-zoom", {});

    zoom.append(media);
    slide.append(zoom);

    return slide;
  }

  // A video plays over its poster, which is what the morph flies. Its slide does not zoom.
  const player = create("ombra-video", {});
  const video = create("video", {});

  video.append(...item.video.map(({ src, type }) => create("source", { src, type: type ?? null })));
  player.append(video);
  media.append(player);
  slide.append(media);

  return slide;
}

/** Shows an item on a thumbnail of the strip, whose button is empty while it is far from view. */
function writeThumbnail(thumbnail: Element, item: OmbraGalleryItem, labels: OmbraLabels) {
  const button = thumbnail.querySelector("button");
  const image = thumbnail.querySelector("img");

  if (button) {
    setAttributes(button, { "aria-label": item.video ? labels.video(item.alt) : item.alt });
  }

  if (!button || !image) return;

  // The grid's source, so the strip costs no extra request.
  setAttributes(image, { src: item.thumbSrc });
  button.querySelector("[data-slot=ombra-video-marker]")?.remove();

  if (item.video) button.append(elementFrom(VIDEO_MARKER));
}

/** One item's thumbnail in the strip. */
function thumbnailFor(item: OmbraGalleryItem, labels: OmbraLabels): HTMLElement {
  const thumbnail = elementFrom(THUMBNAIL);

  setAttributes(thumbnail, { "item-id": item.id });
  writeThumbnail(thumbnail, item, labels);

  return thumbnail;
}

/** What a slide is made from. The rest of an item is written to it as it shows. */
const slideKey = ({ width, height, thumbSrc, video }: OmbraGalleryItem) =>
  JSON.stringify([width, height, thumbSrc, video]);

/** What a thumbnail of the strip is made from. */
const thumbnailKey = ({ alt, thumbSrc, video }: OmbraGalleryItem) =>
  JSON.stringify([alt, thumbSrc, Boolean(video)]);

/** The viewer's elements the recipe writes to. They stay the same from one opening to the next. */
type Viewer = {
  title: HTMLElement | null;
  caption: HTMLElement | null;
  track: OmbraSlidesElement | null;
  strip: HTMLElement | null;
  /** Where the track and the strip look for an item's slide and thumbnail. */
  slides: DocumentFragment | undefined;
  thumbnails: DocumentFragment | undefined;
};

/**
 * The default gallery, a recipe built only from Ombra's public parts. Set `items`, and it makes the
 * triggers and the viewer:
 *
 * ```html
 * <ombra-gallery></ombra-gallery>
 * <script type="module">
 *   document.querySelector("ombra-gallery").items = [{ id: "road", … }];
 * </script>
 * ```
 *
 * An `<ombra-bento>` or `<ombra-mosaic>` inside it replaces the layout, and so does any other
 * element, for triggers of your own: `<ombra-trigger>` around your buttons, or
 * `createGalleryTile`. For another viewer, compose the parts in an `<ombra-root>` instead.
 *
 * It takes the attributes, properties and events of `<ombra-root>`, whose `itemIds` it sets.
 * `thumbnails="false"` leaves the thumbnail strip out of the viewer, and is read once. A single
 * photo never has one.
 *
 * `labels` replaces the English text the gallery writes, such as the names of its buttons.
 */
export class OmbraGalleryElement extends OmbraRootElement {
  #items: readonly OmbraGalleryItem[] = [];
  #labels = ENGLISH;
  #positions: ReadonlyMap<string, number> = new Map();
  #viewer: Viewer | null = null;
  // The items the viewer has a slide and a thumbnail for, and those two.
  readonly #sources = new Map<
    string,
    { item: OmbraGalleryItem; slide: HTMLElement; thumbnail: HTMLElement }
  >();
  // Photos whose full-size file has decoded, so the slide can drop its thumbnail. They stay, so a
  // change of selection never downgrades an outgoing photo.
  readonly #sharp = new Set<string>();
  #loadingFor: { itemId: string; items: readonly OmbraGalleryItem[] } | null = null;
  #stopLoading: (() => void) | undefined;

  /**
   * The photos and videos, in order. Each one's `id` is its stable identity: a reorder keeps the open
   * photo open. Set a new array to change them.
   */
  get items(): readonly OmbraGalleryItem[] {
    return this.#items;
  }

  set items(items: readonly OmbraGalleryItem[]) {
    this.#items = items;
    this.#positions = new Map(items.map(({ id }, position) => [id, position]));
    this.itemIds = items.map(({ id }) => id);
    this.#fill();
  }

  /**
   * The gallery's own text, in English unless the page sets it. Set the ones to change before
   * `items`: the gallery writes them as it makes its elements.
   */
  get labels(): OmbraLabels {
    return this.#labels;
  }

  set labels(labels: Partial<OmbraLabels>) {
    this.#labels = { ...ENGLISH, ...labels };
  }

  override connectedCallback() {
    super.connectedCallback();
    takeEarly(this, ["labels", "items"]);
    this.addEventListener("ombra-render", this.#paint);

    // While the page loads, a layout inside it can be missing.
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", this.#fill, { once: true });
    } else this.#fill();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("ombra-render", this.#paint);
    document.removeEventListener("DOMContentLoaded", this.#fill);
    this.#stopLoading?.();
    this.#loadingFor = null;
  }

  protected override addRootClasses() {
    this.dataset.slot = "ombra-root";
    this.className = cn("block text-foreground", this.className);
  }

  /** Gives the viewer a slide and a thumbnail for each item, and makes it at the first ones. */
  readonly #fill = () => {
    if (!this.isConnected || document.readyState === "loading") return;

    if (!this.#viewer && this.#items.length === 0) return;

    const viewer = (this.#viewer ??= this.#build());

    for (const [itemId, { slide, thumbnail }] of this.#sources) {
      if (this.#positions.has(itemId)) continue;

      slide.remove();
      thumbnail.remove();
      this.#sources.delete(itemId);
    }

    for (const item of this.#items) {
      const known = this.#sources.get(item.id);

      if (known?.item === item) continue;

      if (!known) {
        const source = {
          item,
          slide: slideFor(item, this.#labels),
          thumbnail: thumbnailFor(item, this.#labels),
        };

        this.#sources.set(item.id, source);
        viewer.slides?.append(source.slide);
        viewer.thumbnails?.append(source.thumbnail);
        continue;
      }

      // The track copies a new slide even while the viewer is open, so it gets one only for a change.
      if (slideKey(known.item) !== slideKey(item)) {
        const slide = slideFor(item, this.#labels);

        known.slide.replaceWith(slide);
        known.slide = slide;
      }

      if (thumbnailKey(known.item) !== thumbnailKey(item)) {
        const live = viewer.strip?.querySelector(
          `ombra-thumbnail[item-id="${CSS.escape(item.id)}"]`,
        );

        writeThumbnail(known.thumbnail, item, this.#labels);

        if (live) writeThumbnail(live, item, this.#labels);
      }

      known.item = item;
    }
  };

  #build(): Viewer {
    const content = contentFrom(VIEWER);
    const parts = content.querySelector("template")?.content;
    const track = parts?.querySelector("ombra-slides") ?? null;
    const strip = parts?.querySelector("ombra-thumbnails") ?? null;

    if (parts) nameControls(parts, this.#labels);

    if (strip) setAttributes(strip, { "aria-label": this.#labels.thumbnails });

    if (track) {
      setAttributes(track, {
        "aria-label": this.#labels.slides,
        "aria-roledescription": this.#labels.carousel,
      });
      track.announce = (itemId, position, count) => {
        const item = this.#items[this.#positions.get(itemId) ?? -1];
        const slide = this.#labels.announcement(position, count, Boolean(item?.video));

        return item?.caption ? `${slide}. ${item.caption}` : slide;
      };
    }

    const viewer: Viewer = {
      title: parts?.querySelector("ombra-title") ?? null,
      caption: parts?.querySelector("ombra-caption") ?? null,
      track,
      strip,
      slides: track?.querySelector("template")?.content,
      thumbnails: strip?.querySelector("template")?.content,
    };

    if (this.getAttribute("thumbnails") === "false") strip?.remove();

    if (![...this.children].some(({ localName }) => !["script", "template"].includes(localName))) {
      this.append(create("ombra-gallery-grid", {}));
    }

    this.append(content);

    return viewer;
  }

  readonly #paint = () => {
    const index = Math.max(0, this.#positions.get(this.activeId ?? "") ?? 0);
    const item = this.#items[index];

    if (this.#viewer) {
      const { title, caption } = this.#viewer;

      if (title) title.textContent = item?.alt || item?.caption || this.#labels.untitled;

      if (caption) caption.textContent = item?.caption ?? "";
    }

    this.#paintSlides();
    this.#load(index);
  };

  #paintSlides() {
    for (const slide of this.#viewer?.track?.querySelectorAll("ombra-slide") ?? []) {
      const position = this.#positions.get(slide.getAttribute("item-id") ?? "") ?? -1;
      const item = this.#items[position];
      const image = slide.querySelector("img");

      if (!item) continue;

      setAttributes(slide, {
        "aria-label": this.#labels.position(position + 1, this.#items.length),
      });

      if (!image) continue;

      const active = item.id === this.activeId;
      const sharp = this.#sharp.has(item.id);

      setAttributes(image, {
        "data-active": active ? "true" : "false",
        fetchpriority: active ? "high" : "low",
        srcset: sharp ? item.srcSet : null,
        src: sharp ? item.src : item.thumbSrc,
        alt: active ? item.alt : "",
      });
    }
  }

  /** Loads the full-size files around the active photo while the viewer is open. */
  #load(index: number) {
    const items = this.#items;
    const itemId = this.phase === "closed" ? undefined : items[index]?.id;

    if (this.#loadingFor?.itemId === itemId && this.#loadingFor?.items === items) return;

    this.#stopLoading?.();
    this.#stopLoading = undefined;
    this.#loadingFor = itemId === undefined ? null : { itemId, items };

    if (itemId === undefined) return;

    this.#stopLoading = loadAhead(
      items,
      index,
      (id) => this.#sharp.has(id),
      (id) => {
        this.#sharp.add(id);
        this.#paintSlides();
      },
    );
  }
}
