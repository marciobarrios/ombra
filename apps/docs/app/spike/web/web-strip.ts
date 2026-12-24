import type { OmbraRootElement } from "@ombra/web";
import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";

import type { SpikePhoto } from "../photos";

/** Runs the thumbnail strip, until Ombra has an element for it. */
export function mountStrip(
  strip: HTMLElement,
  items: readonly SpikePhoto[],
  root: OmbraRootElement,
) {
  const row = strip.firstElementChild;
  const buttons = [...strip.querySelectorAll("button")];
  const near = new Set<Element>();
  let active: HTMLButtonElement | null = null;
  let opening: ReturnType<typeof setTimeout> | undefined;
  let unbind: (() => void) | undefined;
  let last = "";

  const centre = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    controller.centre(reduced ? "auto" : "smooth");
  };

  const controller = createThumbnailStrip((overflowing) => {
    const text = overflowing ? "true" : "false";

    if (strip.dataset.overflowing === text) return;

    strip.dataset.overflowing = text;
    centre();
  });

  /** Only a thumbnail near the strip's view and the active one hold an image. */
  const fill = (button: HTMLButtonElement, item: SpikePhoto) => {
    if (!near.has(button) && button !== active) {
      button.replaceChildren();
    } else if (!button.firstChild) {
      const image = document.createElement("img");

      image.src = item.thumbSrc;
      image.alt = "";
      image.className =
        "h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10";
      button.append(image);
    }
  };

  for (const [index, button] of buttons.entries()) {
    const item = items[index];

    if (!item) continue;

    button.addEventListener("click", () => {
      root.goTo(item.id);
    });
    controller.watch(button, (visible) => {
      if (visible) near.add(button);
      else near.delete(button);

      fill(button, item);
    });
  }

  const stop = () => {
    clearTimeout(opening);
    opening = undefined;
    unbind?.();
    unbind = undefined;
  };

  return {
    stop,

    paint(index: number) {
      const open = root.phase !== "closed";

      if (!open) {
        stop();
      } else if (opening === undefined && row instanceof HTMLElement) {
        // After the open's first frame, which does as little as it can (MAR-599).
        opening = setTimeout(() => {
          unbind = controller.bind(strip, row);
          centre();
        });
      }

      const next = buttons[index] ?? null;

      if (next !== active) {
        const left = active;

        active = next;

        for (const button of [left, next]) {
          const item = button && items[buttons.indexOf(button)];

          if (!button || !item) continue;

          button.dataset.active = button === active ? "true" : "false";
          button.toggleAttribute("aria-current", false);

          if (button === active) button.setAttribute("aria-current", "true");

          fill(button, item);
        }
      }

      const now = `${index} ${root.phase}`;

      if (now !== last && unbind) centre();

      last = now;
    },
  };
}
