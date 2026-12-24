// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { SpikePhoto } from "../photos";

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const icon = (path: string, className = "size-5") =>
  `<svg viewBox="0 0 20 20" class="${className}" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>`;

const tile = (item: SpikePhoto, className: string) => `
  <ombra-trigger item-id="${item.id}">
    <button type="button" class="block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${className}">
      <img sizes="(min-width: 768px) 33vw, 50vw" srcset="${item.srcSet}" src="${item.thumbSrc}" alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" class="h-full w-full rounded-[inherit] object-cover">
    </button>
  </ombra-trigger>`;

const slide = (item: SpikePhoto, position: number, count: number) => `
  <ombra-slide item-id="${item.id}" aria-label="${position} of ${count}">
    <ombra-media width="${item.width}" height="${item.height}" class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5">
      <img data-slot="ombra-image" data-active="false" sizes="100vw" src="${item.thumbSrc}" alt="" width="${item.width}" height="${item.height}" draggable="false" class="rounded-[inherit] group-data-[status=error]/media:opacity-0">
      <span data-slot="ombra-media-fallback" class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex">This photo could not load.</span>
    </ombra-media>
  </ombra-slide>`;

const arrow = (slot: string, label: string, path: string, side: string) => `
  <div data-slot="ombra-chrome" class="pointer-events-none absolute inset-y-0 flex items-center ${side}">
    <button type="button" data-slot="${slot}" aria-label="${label}" class="pointer-events-auto inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-(--ombra-surface)/40 text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30">${icon(path, "size-5 rtl:-scale-x-100")}</button>
  </div>`;

const strip = (items: readonly SpikePhoto[]) => `
  <nav data-slot="ombra-thumbnails" data-overflowing="false" aria-label="Thumbnails" class="touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory [@media(max-height:30rem)]:hidden">
    <div data-slot="ombra-thumbnails-row" class="mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]">
      ${items
        .map(
          (item) =>
            `<button type="button" data-slot="ombra-thumbnail" data-active="false" aria-label="${escape(item.alt)}" class="relative size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"></button>`,
        )
        .join("")}
    </div>
  </nav>`;

/**
 * The page's HTML, as a server or a person would write it. The counter, arrows, caption and strip
 * are the bench's own until they are Ombra elements.
 */
export function galleryHtml(items: readonly SpikePhoto[]): string {
  const tiles = masonryClasses(items.map((item) => frameRatio(item.frame)));

  return `
<ombra-root data-slot="ombra-root" class="text-foreground">
  <div data-slot="ombra-gallery-grid" class="${MASONRY_GRID}">
    ${items.map((item, index) => tile(item, tiles[index] ?? "")).join("")}
  </div>
  <ombra-portal>
    <template>
      <ombra-backdrop></ombra-backdrop>
      <ombra-content data-slot="ombra-viewer">
        <ombra-title class="sr-only"></ombra-title>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <div data-slot="ombra-chrome">
            <header class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
              <span data-slot="ombra-counter" class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"></span>
              <ombra-close>
                <button type="button" aria-label="Close">${icon("M5 5 L15 15 M15 5 L5 15")}</button>
              </ombra-close>
            </header>
          </div>
          <div class="relative min-h-0 min-w-0 flex-1">
            <ombra-slides aria-label="Photographs">
              <template>
                ${items.map((item, index) => slide(item, index + 1, items.length)).join("")}
              </template>
            </ombra-slides>
            ${arrow("ombra-previous", "Previous photo", "M12 4 L6 10 L12 16", "start-2")}
            ${arrow("ombra-next", "Next photo", "M8 4 L14 10 L8 16", "end-2")}
          </div>
          <div data-slot="ombra-chrome">
            <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <div data-slot="ombra-caption" class="mb-3 box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80 [@media(max-height:30rem)]:mb-0"></div>
              ${items.length > 1 ? strip(items) : ""}
            </footer>
          </div>
        </div>
      </ombra-content>
    </template>
  </ombra-portal>
</ombra-root>`;
}
