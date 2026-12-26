import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";

import { create, setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { onChange } from "./on-change";
import { ORDER, OmbraElement } from "./ombra-element";
import { arrange, copyContent, templateSources } from "./sources";

// The cues fade on the strip's scroll timeline: the start one in over the first 20px, the end one
// out over the last 20px. They show only while the strip overflows, motion is allowed and the
// browser has scroll timelines. The `ombra-edge-fade` keyframe ships in Ombra's CSS.
const CUE =
  "pointer-events-none absolute inset-y-1 z-1 hidden w-5 animate-ombra-edge-fade [animation-timeline:--ombra-strip] in-data-[overflowing=true]:motion-safe:supports-[(animation-timeline:--ombra-strip)_and_(scroll-timeline:--ombra-strip_inline)_and_(timeline-scope:--ombra-strip)_and_(animation-range:calc(100%_-_20px)_100%)]:block";

/** The strip's own elements, around the thumbnails. */
function stripElements(label: string | null) {
  const nav = create("nav", {
    "data-slot": "ombra-thumbnails",
    "aria-label": label,
    class:
      "block touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory",
  });

  const row = create("div", {
    "data-slot": "ombra-thumbnails-row",
    // Half a default thumbnail each side, so the first and last can rest centred.
    class:
      "mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]",
  });

  // The strip's scroll timeline runs from its start edge, the right one right to left.
  const start = create("span", {
    "data-slot": "ombra-strip-edge-start",
    "aria-hidden": "true",
    class: `${CUE} start-0 bg-[linear-gradient(to_right,var(--ombra-surface),transparent)] [animation-range:0px_20px] rtl:bg-[linear-gradient(to_left,var(--ombra-surface),transparent)]`,
  });

  const end = create("span", {
    "data-slot": "ombra-strip-edge-end",
    "aria-hidden": "true",
    class: `${CUE} end-0 bg-[linear-gradient(to_left,var(--ombra-surface),transparent)] [animation-direction:reverse] [animation-range:calc(100%_-_20px)_100%] rtl:bg-[linear-gradient(to_right,var(--ombra-surface),transparent)]`,
  });

  nav.append(row);

  return { nav, row, start, end };
}

/**
 * The thumbnail strip: a horizontal scroller. Its `<template>` holds an `<ombra-thumbnail>` for each
 * item, and the strip copies what each holds to the page as it comes near view. It keeps the active
 * one in view, snaps once the thumbnails overflow it, and then fades a cue in at each end with more
 * beyond. Name it with `aria-label` in the reader's language. With fewer than two items it shows
 * nothing.
 */
export class OmbraThumbnailsElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  #label: string | null = null;

  protected mount(gallery: Gallery): MountedPart {
    this.dataset.slot = "ombra-thumbnails-frame";
    this.addClasses("relative block min-w-0 [timeline-scope:--ombra-strip]");

    // It names the scroller inside, which has the role.
    this.#label = this.getAttribute("aria-label") ?? this.#label;
    this.removeAttribute("aria-label");

    let strip: ReturnType<OmbraThumbnailsElement["build"]> | null = null;

    const shown = onChange((several: boolean) => {
      if (!several) return undefined;

      const built = this.build(gallery);

      strip = built;

      return () => {
        strip = null;
        built.stop();
      };
    });

    return {
      paint: () => {
        shown.set(gallery.state.itemIds.length > 1);
        strip?.paint();
      },
      committed: () => strip?.committed(),
      stop: shown.stop,
    };
  }

  private build(gallery: Gallery) {
    const { nav, row, start, end } = stripElements(this.#label);
    const sourceOf = templateSources(this, "ombra-thumbnail");
    const thumbnails = new Map<string, Thumbnail>();
    let unbind: (() => void) | undefined;

    const centre = () => {
      controller.centre(gallery.reduced ? "auto" : "smooth");
    };

    const controller = createThumbnailStrip((overflowing) => {
      const text = overflowing ? "true" : "false";

      if (this.dataset.overflowing === text) return;

      setAttributes(this, { "data-overflowing": text });
      setAttributes(nav, { "data-overflowing": text });
      centre();
    });

    const fill = (itemId: string, thumbnail: Thumbnail) => {
      const wanted = thumbnail.near || thumbnail.unnamed || itemId === gallery.state.activeId;

      if (wanted === thumbnail.filled) return;

      thumbnail.filled = wanted;
      thumbnail.button.replaceChildren(...(wanted ? copyContent(thumbnail.source) : []));
    };

    const make = (itemId: string): Thumbnail | null => {
      const from = sourceOf(itemId);
      const source = from?.querySelector("button");

      if (!from || !source) return null;

      const element = document.importNode(from, false);
      const button = document.importNode(source, false);

      const thumbnail: Thumbnail = {
        element,
        button,
        source,
        near: false,
        filled: false,
        // What it holds may be its name.
        unnamed:
          !source.getAttribute("aria-label")?.trim() || source.hasAttribute("aria-labelledby"),
        unwatch: controller.watch(button, (near) => {
          thumbnail.near = near;
          fill(itemId, thumbnail);
        }),
      };

      element.append(button);

      return thumbnail;
    };

    const listed = onChange((itemIds: readonly string[]) => {
      const kept = new Set(itemIds);

      for (const [itemId, { element, unwatch }] of thumbnails) {
        if (kept.has(itemId)) continue;

        unwatch();
        element.remove();
        thumbnails.delete(itemId);
      }

      const order: HTMLElement[] = [];

      for (const itemId of itemIds) {
        const thumbnail = thumbnails.get(itemId) ?? make(itemId);

        if (!thumbnail) continue;

        thumbnails.set(itemId, thumbnail);
        fill(itemId, thumbnail);
        order.push(thumbnail.element);
      }

      arrange(row, order, null);

      return undefined;
    });

    const activated = onChange((activeId: string | null) => {
      const refill = () => {
        const thumbnail = activeId === null ? undefined : thumbnails.get(activeId);

        if (activeId !== null && thumbnail) fill(activeId, thumbnail);
      };

      refill();

      // Empties the one it leaves, unless that is still near view.
      return refill;
    });

    const moved = onChange((_activeId: string | null, _phase: string) => {
      centre();

      return undefined;
    });

    setAttributes(nav, { "data-overflowing": "false" });
    this.append(nav, start, end);

    // After the open's first frame, which does as little as it can (MAR-599).
    const opening = setTimeout(() => {
      unbind = controller.bind(nav, row);
      centre();
    });

    return {
      paint: () => {
        listed.set(gallery.state.itemIds);
        activated.set(gallery.state.activeId);
      },
      committed: () => {
        moved.set(gallery.state.activeId, gallery.state.phase);
      },
      stop: () => {
        clearTimeout(opening);
        unbind?.();
        this.removeAttribute("data-overflowing");

        for (const node of [nav, start, end]) node.remove();
      },
    };
  }
}

/** One thumbnail on the page. */
type Thumbnail = {
  element: HTMLElement;
  button: HTMLButtonElement;
  /** The template's button, which holds the content. */
  source: HTMLButtonElement;
  near: boolean;
  filled: boolean;
  unnamed: boolean;
  unwatch: () => void;
};
