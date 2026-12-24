import "@ombra/web";

import { loadAhead } from "@useombra/core/load-window";

import { photos, spikePhotos } from "../photos";
import type { SpikePhoto } from "../photos";
import { galleryHtml } from "./web-html";
import { mountStrip } from "./web-strip";

// Odd tiles turn one way with `rotate`, even ones the other with `transform`, as on `/spike`.
const TILTED =
  "[&_ombra-trigger:nth-child(odd)>button]:-rotate-4 [&_ombra-trigger:nth-child(even)>button]:[transform:rotate(3deg)]";

export function mountWebBench(host: HTMLElement, query: URLSearchParams): () => void {
  const count = Number(query.get("photos"));
  const counted = Number.isInteger(count) && count >= 1 && count <= 5000;
  const rtl = query.get("dir") === "rtl";
  const items = counted ? spikePhotos(count) : photos;

  // On `<html>`, as a right-to-left site sets it, so the viewer inherits it too.
  if (rtl) document.documentElement.dir = "rtl";

  if (query.get("tilt") === "1") host.className = TILTED;

  host.innerHTML = galleryHtml(items);

  const stop = scriptGallery(host, items, query);

  return () => {
    stop();
    host.replaceChildren();

    if (rtl) document.documentElement.removeAttribute("dir");
  };
}

/** The page's own script: what it adds to the elements in its HTML. */
function scriptGallery(host: HTMLElement, items: readonly SpikePhoto[], query: URLSearchParams) {
  const root = host.querySelector("ombra-root");
  const viewer = root?.querySelector("ombra-portal > template");

  if (!root || !(viewer instanceof HTMLTemplateElement)) return () => undefined;

  root.setAttribute("morph", query.get("engine") ?? "flip");
  root.setAttribute("morph-fallback", query.get("fallback") === "auto" ? "auto" : "off");
  root.toggleAttribute("slow", query.get("slow") === "1");

  // The viewer's elements stay the same from one opening to the next, so these hold for good.
  const part = <Found extends Element>(selector: string) =>
    viewer.content.querySelector<Found>(selector);

  const track = viewer.content.querySelector("ombra-slides");
  const title = viewer.content.querySelector("ombra-title");
  const counter = part("[data-slot=ombra-counter]");
  const caption = part("[data-slot=ombra-caption]");
  const previous = part<HTMLButtonElement>("[data-slot=ombra-previous]");
  const next = part<HTMLButtonElement>("[data-slot=ombra-next]");
  const nav = part<HTMLElement>("[data-slot=ombra-thumbnails]");
  const strip = nav && mountStrip(nav, items, root);

  // Photos whose full-size file can paint.
  const sharp = new Set<string>();
  let loadingFor: string | null = null;
  let stopLoading: (() => void) | undefined;

  if (track) {
    track.announce = (_itemId, position, total) => {
      const text = items[position - 1]?.caption;

      return `Image ${position} of ${total}${text ? `. ${text}` : ""}`;
    };
  }

  previous?.addEventListener("click", () => {
    root.step(-1);
  });
  next?.addEventListener("click", () => {
    root.step(1);
  });

  const paintPhotos = () => {
    for (const slide of track?.querySelectorAll("ombra-slide") ?? []) {
      const itemId = slide.getAttribute("item-id");
      const item = items.find(({ id }) => id === itemId);
      const image = slide.querySelector("img");

      if (!item || !image) continue;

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
    const index = Math.max(0, root.itemIds.indexOf(root.activeId ?? ""));
    const item = items[index];

    if (title) title.textContent = item?.alt ?? "";

    if (caption) caption.textContent = item?.caption ?? "";

    if (counter) counter.textContent = `${index + 1} / ${items.length}`;

    if (previous) previous.disabled = index === 0;

    if (next) next.disabled = index === items.length - 1;

    strip?.paint(index);
    paintPhotos();
    load(index);
  };

  root.addEventListener("ombra-render", paint);

  return () => {
    root.removeEventListener("ombra-render", paint);
    stopLoading?.();
    strip?.stop();
  };
}
