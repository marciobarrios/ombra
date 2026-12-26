import { formatDuration } from "@useombra/core/video-playback";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { SpikePhoto } from "../photos";
import type { GalleryRecipe } from "../vanilla/recipe";

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const icon = (path: string, className = "size-5") =>
  `<svg viewBox="0 0 20 20" class="${className}" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>`;

const play = (className: string) =>
  `<svg viewBox="0 0 24 24" class="${className}" aria-hidden="true"><path d="M8 6 L18 12 L8 18 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round" /></svg>`;

const thumbnailImage = (item: SpikePhoto) =>
  `<img sizes="(min-width: 768px) 33vw, 50vw" srcset="${item.srcSet}" src="${item.thumbSrc}" alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" class="h-full w-full rounded-[inherit] object-cover">`;

/** The poster and its badge share a box, so the morph hides both while it flies. */
const poster = (item: SpikePhoto, clock: string | null) => `
  <span data-poster class="relative block h-full w-full rounded-[inherit]">
    ${thumbnailImage(item)}
    <span data-slot="ombra-play-badge" aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span class="flex size-11 items-center justify-center rounded-full bg-white/90 text-neutral-900">${play("size-6")}</span>
    </span>
    ${clock ? `<span data-slot="ombra-video-duration" class="pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white">${clock}</span>` : ""}
  </span>`;

/** One item's trigger. */
export function tileHtml(item: SpikePhoto, className = "") {
  const clock = item.duration === undefined ? null : formatDuration(item.duration);
  const name = [`Play video: ${item.alt}`, ...(clock ? [clock] : [])].join(", ");

  return `
  <ombra-trigger item-id="${item.id}"${item.video ? ' media="[data-poster]"' : ""}>
    <button type="button"${item.video ? ` aria-label="${escape(name)}"` : ""} class="block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${className}">
      ${item.video ? poster(item, clock) : thumbnailImage(item)}
    </button>
  </ombra-trigger>`;
}

const mediaHtml = (item: SpikePhoto) => `
  <ombra-media width="${item.width}" height="${item.height}" class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5">
    <img data-slot="ombra-image" data-active="false" sizes="100vw" src="${item.thumbSrc}" alt="" width="${item.width}" height="${item.height}" draggable="false" class="rounded-[inherit] group-data-[status=error]/media:opacity-0">
    <span data-slot="ombra-media-fallback" class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex">This photo could not load.</span>
    ${
      item.video
        ? `<ombra-video><video>${item.video
            .map((source) => `<source src="${source.src}" type="${source.type}">`)
            .join("")}</video></ombra-video>`
        : ""
    }
  </ombra-media>`;

/** One item's slide. A video slide does not zoom. */
export const slideHtml = (item: SpikePhoto) => `
  <ombra-slide item-id="${item.id}">
    ${item.video ? mediaHtml(item) : `<ombra-zoom>${mediaHtml(item)}</ombra-zoom>`}
  </ombra-slide>`;

/** One item's thumbnail in the strip. */
export const stripHtml = (item: SpikePhoto) => `
  <ombra-thumbnail item-id="${item.id}">
    <button type="button" aria-label="${escape(item.video ? `Video: ${item.alt}` : item.alt)}" class="relative">
      <img src="${item.thumbSrc}" alt="" class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10">
      ${item.video ? `<span data-slot="ombra-video-marker" aria-hidden="true" class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white">${play("size-2.5")}</span>` : ""}
    </button>
  </ombra-thumbnail>`;

const control = (tag: string, label: string, content: string, className = "") =>
  `<${tag}><button type="button" aria-label="${label}" class="${className}">${content}</button></${tag}>`;

const arrow = (tag: string, label: string, path: string, side: string) => `
  <ombra-chrome class="pointer-events-none absolute inset-y-0 flex items-center ${side}">
    ${control(tag, label, icon(path, "size-5 rtl:-scale-x-100"), "pointer-events-auto bg-(--ombra-surface)/40")}
  </ombra-chrome>`;

const RESET = `<svg viewBox="0 0 20 20" class="size-5" aria-hidden="true"><rect x="5" y="5" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /></svg>`;

/** The page's HTML, as a server or a person would write it. */
export function galleryHtml(items: readonly SpikePhoto[], defaultActiveId = ""): string {
  const tiles = masonryClasses(items.map((item) => frameRatio(item.frame)));

  return `
<ombra-root data-slot="ombra-root" class="text-foreground"${defaultActiveId && ` default-active-id="${defaultActiveId}"`}>
  <div data-slot="ombra-gallery-grid" class="${MASONRY_GRID}">
    ${items.map((item, index) => tileHtml(item, tiles[index])).join("")}
  </div>
  <ombra-portal>
    <template>
      <ombra-backdrop></ombra-backdrop>
      <ombra-content data-slot="ombra-viewer">
        <ombra-title class="sr-only"></ombra-title>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <ombra-chrome>
            <header class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
              <ombra-counter class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"></ombra-counter>
              <div class="flex items-center gap-1">
                ${control("ombra-zoom-out", "Zoom out", icon("M4 10 H16"))}
                ${control("ombra-zoom-reset", "Reset zoom", RESET)}
                ${control("ombra-zoom-in", "Zoom in", icon("M10 4 V16 M4 10 H16"))}
                ${control("ombra-close", "Close", icon("M5 5 L15 15 M15 5 L5 15"))}
              </div>
            </header>
          </ombra-chrome>
          <div class="relative min-h-0 min-w-0 flex-1">
            <ombra-slides aria-label="Photographs">
              <template>${items.map(slideHtml).join("")}</template>
            </ombra-slides>
            ${arrow("ombra-previous", "Previous photo", "M12 4 L6 10 L12 16", "start-2")}
            ${arrow("ombra-next", "Next photo", "M8 4 L14 10 L8 16", "end-2")}
          </div>
          <ombra-chrome>
            <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <ombra-caption class="mb-3 [@media(max-height:30rem)]:mb-0"></ombra-caption>
              <ombra-thumbnails aria-label="Thumbnails" class="[@media(max-height:30rem)]:hidden">
                <template>${items.map(stripHtml).join("")}</template>
              </ombra-thumbnails>
            </footer>
          </ombra-chrome>
        </div>
      </ombra-content>
    </template>
  </ombra-portal>
</ombra-root>`;
}

const plainTile = (item: SpikePhoto, trigger: string, className: string) => `
  <ombra-trigger item-id="${item.id}" ${trigger}>
    <button type="button" class="block overflow-hidden ${className}">
      <img src="${item.thumbSrc}" alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" class="size-full object-cover">
    </button>
  </ombra-trigger>`;

/** The `/spike/zoom` bench: a viewer composed from the parts, with its own labels. */
export function zoomHtml({ items, labels, sizes, zooms }: GalleryRecipe): string {
  const slides = items.map((item, index) => {
    const media = `
      <ombra-media width="${item.width}" height="${item.height}" class="rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10">
        <img sizes="${sizes}" srcset="${item.srcSet}" src="${item.src}" alt="" width="${item.width}" height="${item.height}" draggable="false" class="rounded-[inherit]">
      </ombra-media>`;

    return `
      <ombra-slide item-id="${item.id}" aria-label="${escape(item.alt)}">
        ${zooms(index) ? `<ombra-zoom>${media}</ombra-zoom>` : media}
      </ombra-slide>`;
  });

  return `
<ombra-root>
  <div class="grid grid-cols-4 gap-3">
    ${items.map((item) => plainTile(item, "", "aspect-square rounded-[6px]")).join("")}
  </div>
  <ombra-portal>
    <template>
      <ombra-backdrop></ombra-backdrop>
      <ombra-content data-slot="ombra-viewer">
        <ombra-title class="sr-only"></ombra-title>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <header class="flex items-center justify-between gap-2 p-3">
            ${control("ombra-close", labels.close, "×")}
            <div class="flex gap-1">
              ${control("ombra-zoom-out", labels.zoomOut, "−")}
              ${control("ombra-zoom-reset", labels.zoomReset, "1")}
              ${control("ombra-zoom-in", labels.zoomIn, "+")}
            </div>
          </header>
          <div class="min-h-0 flex-1">
            <ombra-slides><template>${slides.join("")}</template></ombra-slides>
          </div>
        </div>
      </ombra-content>
    </template>
  </ombra-portal>
</ombra-root>`;
}

/** One message of the feed, whose photos are a gallery of their own. */
export type Message = { id: string; photos: readonly SpikePhoto[] };

/** One root for a feed of messages, each its own gallery. */
export function feedHtml(messages: readonly Message[]): string {
  const slides = messages
    .flatMap((message) => message.photos)
    .map(
      (item) => `
      <ombra-slide item-id="${item.id}">
        <ombra-media width="${item.width}" height="${item.height}">
          <img src="${item.src}" alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" draggable="false">
        </ombra-media>
      </ombra-slide>`,
    );

  const rows = messages.map(
    (message) => `
    <li class="flex gap-2">
      ${message.photos
        .map((item) => plainTile(item, `payload="${message.id}"`, "size-20 rounded-md"))
        .join("")}
    </li>`,
  );

  return `
<ombra-root morph="fade">
  <ol class="grid gap-2">${rows.join("")}</ol>
  <ombra-portal>
    <template>
      <ombra-backdrop></ombra-backdrop>
      <ombra-content data-slot="ombra-viewer">
        <ombra-title class="sr-only"></ombra-title>
        <ombra-counter class="p-3 font-mono text-xs"></ombra-counter>
        <div class="min-h-0 flex-1">
          <ombra-slides><template>${slides.join("")}</template></ombra-slides>
        </div>
      </ombra-content>
    </template>
  </ombra-portal>
</ombra-root>`;
}
