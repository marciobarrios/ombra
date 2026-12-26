import type { OmbraRootElement } from "@ombra/web";
import { loadAhead } from "@useombra/core/load-window";

import type { SpikePhoto } from "../photos";
import { galleryHtml, slideHtml, stripHtml, tileHtml } from "./web-html";

function elementsFrom(html: string): DocumentFragment {
  const template = document.createElement("template");

  template.innerHTML = html;

  return document.importNode(template.content, true);
}

/** What the viewer's `<template>` holds. Its elements stay the same from one opening to the next. */
function viewerOf(root: OmbraRootElement): DocumentFragment | null {
  const template = root.querySelector("ombra-portal > template");

  return template instanceof HTMLTemplateElement ? template.content : null;
}

/** Keeps the viewer's title on the active photo. Returns the stop. */
export function titleViewer(root: OmbraRootElement, items: readonly SpikePhoto[]): () => void {
  const title = viewerOf(root)?.querySelector("ombra-title");

  const paint = () => {
    if (title) title.textContent = items.find(({ id }) => id === root.activeId)?.alt ?? "";
  };

  root.addEventListener("ombra-render", paint);

  return () => {
    root.removeEventListener("ombra-render", paint);
  };
}

export type WebGallery = {
  root: OmbraRootElement;
  /** Shows other photos, as a page that adds or removes some does. */
  setItems: (items: readonly SpikePhoto[]) => void;
  stop: () => void;
};

/**
 * A gallery with every part, and the page's own script for it: the title, the caption and the
 * full-size files.
 */
export function mountGallery(
  host: HTMLElement,
  first: readonly SpikePhoto[],
  defaultActiveId?: string,
): WebGallery | null {
  host.innerHTML = galleryHtml(first, defaultActiveId);

  const root = host.querySelector("ombra-root");
  const viewer = root && viewerOf(root);

  if (!root || !viewer) return null;

  const grid = root.querySelector("[data-slot=ombra-gallery-grid]");
  const track = viewer.querySelector("ombra-slides");
  const strip = viewer.querySelector("ombra-thumbnails");
  const title = viewer.querySelector("ombra-title");
  const caption = viewer.querySelector("ombra-caption");
  // Photos whose full-size file can paint.
  const sharp = new Set<string>();
  let items = first;
  let loadingFor: string | null = null;
  let stopLoading: (() => void) | undefined;

  if (track) {
    track.announce = (itemId, position, count) => {
      const item = items.find(({ id }) => id === itemId);
      const text = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

      return item?.caption ? `${text}. ${item.caption}` : text;
    };
  }

  const paintPhotos = () => {
    for (const slide of track?.querySelectorAll("ombra-slide") ?? []) {
      const itemId = slide.getAttribute("item-id");
      const at = items.findIndex(({ id }) => id === itemId);
      const item = items[at];
      const image = slide.querySelector("img");
      const label = `${at + 1} of ${items.length}`;

      if (!item) continue;

      if (slide.getAttribute("aria-label") !== label) slide.setAttribute("aria-label", label);

      if (!image) continue;

      const active = item.id === root.activeId;

      image.dataset.active = active ? "true" : "false";
      image.alt = active ? item.alt : "";
      image.fetchPriority = active ? "high" : "low";

      if (sharp.has(item.id) && image.getAttribute("src") !== item.src) {
        image.srcset = item.srcSet;
        image.src = item.src;
      }
    }
  };

  const load = (index: number) => {
    const viewing = root.phase === "closed" ? null : root.activeId;

    if (viewing === loadingFor) return;

    stopLoading?.();
    loadingFor = viewing;
    stopLoading =
      viewing === null
        ? undefined
        : loadAhead(
            items,
            index,
            (itemId) => sharp.has(itemId),
            (itemId) => {
              sharp.add(itemId);
              paintPhotos();
            },
          );
  };

  const paint = () => {
    const index = Math.max(
      0,
      items.findIndex(({ id }) => id === root.activeId),
    );

    const item = items[index];

    if (title) title.textContent = item?.alt ?? "";

    if (caption) caption.textContent = item?.caption ?? "";

    paintPhotos();
    load(index);
  };

  root.addEventListener("ombra-render", paint);

  return {
    root,

    setItems(next) {
      const kept = new Set(next.map(({ id }) => id));
      const before = new Set(items.map(({ id }) => id));
      const added = next.filter(({ id }) => !before.has(id));

      const triggers = () =>
        new Map(
          [...root.querySelectorAll("ombra-trigger")].map((t) => [t.getAttribute("item-id"), t]),
        );

      items = next;

      // The slide and the thumbnail come first: the trigger is what adds the item to the gallery.
      track?.querySelector("template")?.content.append(elementsFrom(added.map(slideHtml).join("")));
      strip?.querySelector("template")?.content.append(elementsFrom(added.map(stripHtml).join("")));

      for (const [itemId, trigger] of triggers()) if (!kept.has(itemId ?? "")) trigger.remove();

      grid?.append(elementsFrom(added.map((item) => tileHtml(item)).join("")));

      const placed = triggers();
      let previous: Element | null = null;

      for (const { id } of next) {
        const trigger = placed.get(id);

        if (!trigger) continue;

        const after: Element | null = previous
          ? previous.nextElementSibling
          : (grid?.firstElementChild ?? null);

        if (after !== trigger) grid?.insertBefore(trigger, after);

        previous = trigger;
      }
    },

    stop() {
      root.removeEventListener("ombra-render", paint);
      stopLoading?.();
    },
  };
}
