import type { SpikePhoto } from "../photos";
import type { GalleryRecipe } from "../vanilla/recipe";

// The page's HTML, as a server or a person would write it: galleries composed from the parts.

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const control = (tag: string, label: string, content: string) =>
  `<${tag}><button type="button" aria-label="${label}">${content}</button></${tag}>`;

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
