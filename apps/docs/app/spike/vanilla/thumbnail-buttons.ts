import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";

import type { SpikePhoto } from "../photos";
import { setAttributes } from "../../../../../registry/web/src/attributes";
import { createThumbnail, createThumbnailImage } from "./viewer-elements";

type Thumbnail = { item: SpikePhoto; element: HTMLButtonElement; near: boolean };

/** The strip's buttons. Only the active one and those near the strip's view hold an image. */
export function createThumbnailButtons(
  items: readonly SpikePhoto[],
  strip: HTMLElement,
  row: HTMLElement,
  pressed: (itemId: string) => void,
  measured: (overflowing: boolean) => void,
) {
  const controller = createThumbnailStrip(measured);
  const byElement = new Map<Element, Thumbnail>();
  let active: Thumbnail | null = null;

  const fill = ({ item, element, near }: Thumbnail, isActive: boolean) => {
    if (!near && !isActive) element.replaceChildren();
    else if (!element.firstChild) element.append(createThumbnailImage(item));
  };

  const thumbnails = items.map((item) => ({ item, element: createThumbnail(item), near: false }));

  for (const thumbnail of thumbnails) byElement.set(thumbnail.element, thumbnail);

  row.append(...byElement.keys());

  // One listener, however many photos there are.
  row.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("[data-slot=ombra-thumbnail]");
    const thumbnail = button && byElement.get(button);

    if (thumbnail) pressed(thumbnail.item.id);
  });

  const stops = thumbnails.map((thumbnail) =>
    controller.watch(thumbnail.element, (near) => {
      thumbnail.near = near;
      fill(thumbnail, thumbnail === active);
    }),
  );

  return {
    paint(index: number) {
      const next = thumbnails[index] ?? null;

      if (next === active) return;

      if (active) {
        setAttributes(active.element, { "data-active": "false", "aria-current": null });
        fill(active, false);
      }

      if (next) {
        setAttributes(next.element, { "data-active": "true", "aria-current": "true" });
        fill(next, true);
      }

      active = next;
    },

    /** Starts measuring and watching, once the open's first frame is out. */
    start() {
      stops.push(controller.bind(strip, row));
    },

    centre: controller.centre,

    destroy() {
      for (const stop of stops) stop();
    },
  };
}
