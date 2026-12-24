import type { GalleryRoot } from "@useombra/core/gallery-root";
import { initialMediaState, mediaReducer, watchImage } from "@useombra/core/media-status";
import { slideRuns, slideSpan } from "@useombra/core/slide-window";

import type { SpikePhoto } from "../photos";
import { setAttributes } from "../../../../../registry/web/src/attributes";
import { onChange } from "../../../../../registry/web/src/on-change";
import type { ChangeEffect } from "../../../../../registry/web/src/on-change";
import type { GalleryRecipe } from "./recipe";
import { createPhoto, createSlide, createSpacer, sizeSpacer } from "./viewer-elements";

type Photo = {
  active: ChangeEffect<[boolean]>;
  full: ChangeEffect<[boolean]>;
  remove: () => void;
};

/** A slide on the track, and its photo while the slide is near enough to view to hold one. */
type Slide = { element: HTMLElement; photo: Photo | null; unregister: () => void };

/** Which slides exist, and what they show. */
export type SlideWindow = {
  /** The positions of the active item, the centred slide and a navigation's destination, or -1. */
  anchors: readonly number[];
  reach: number;
  contentReach: number;
  /** Photos whose full-size file can paint. */
  sharp: ReadonlySet<string>;
};

/**
 * Keeps the track's slides, photos and spacers to the window the core works out. A slide that stays
 * is never moved, since moving an element would drop its scroll snap and reload its image.
 */
export function createTrackSlides(
  recipe: GalleryRecipe,
  root: Pick<GalleryRoot, "registerSlide" | "registerMedia" | "registerZoom">,
  /** The slides go before this element. */
  end: HTMLElement,
) {
  const { items } = recipe;
  const slides = new Map<string, Slide>();
  const spacers = new Map<number, HTMLElement>();

  const mountPhoto = (
    slide: HTMLElement,
    item: SpikePhoto,
    index: number,
    state: { active: boolean; full: boolean },
  ): Photo => {
    const { image, media, zoom } = createPhoto(item, recipe.sizes, recipe.zooms(index));
    const { id: itemId, width, height } = item;

    const active = onChange((isActive: boolean) => {
      setAttributes(image, {
        "data-active": isActive ? "true" : "false",
        alt: isActive ? item.alt : "",
        fetchpriority: isActive ? "high" : "low",
      });

      return undefined;
    });

    // Written only when it changes: an open shows the thumbnail on this same image meanwhile.
    const full = onChange((isFull: boolean) => {
      setAttributes(image, {
        srcset: isFull ? item.srcSet : null,
        src: isFull ? item.src : item.thumbSrc,
      });

      return undefined;
    });

    active.set(state.active);
    full.set(state.full);

    let loading = initialMediaState;

    setAttributes(media, { "data-status": loading.status });
    slide.append(zoom ?? media);

    const stops = [
      root.registerMedia({ itemId, element: media, width, height }),
      watchImage(media, (action) => {
        loading = mediaReducer(loading, action);
        setAttributes(media, { "data-status": loading.status });
      }),
    ];

    if (zoom) stops.push(root.registerZoom({ itemId, element: zoom }));

    return {
      active,
      full,
      remove: () => {
        for (const stop of stops) stop();

        (zoom ?? media).remove();
      },
    };
  };

  const removeSlide = ({ element, photo, unregister }: Slide) => {
    photo?.remove();
    unregister();
    element.remove();
  };

  const mountSlide = (item: SpikePhoto, index: number): Slide => {
    const element = createSlide(recipe.slideLabel(item, index + 1, items.length));

    return {
      element,
      photo: null,
      unregister: root.registerSlide({ itemId: item.id, element }),
    };
  };

  return {
    paint({ anchors, reach, contentReach, sharp }: SlideWindow) {
      const runs = slideRuns(anchors, reach, items.length);
      const [active] = anchors;
      const order: HTMLElement[] = [];

      for (const run of runs) {
        if (run.kind === "spacer") {
          const spacer = spacers.get(run.start) ?? createSpacer();

          sizeSpacer(spacer, run.slides);
          spacers.set(run.start, spacer);
          order.push(spacer);
          continue;
        }

        for (const [offset, item] of items.slice(run.start, run.end).entries()) {
          const slide = slides.get(item.id) ?? mountSlide(item, run.start + offset);

          slides.set(item.id, slide);
          order.push(slide.element);
        }
      }

      const kept = new Set(order);

      for (const [itemId, slide] of slides) {
        if (kept.has(slide.element)) continue;

        removeSlide(slide);
        slides.delete(itemId);
      }

      for (const [start, spacer] of spacers) {
        if (kept.has(spacer)) continue;

        spacer.remove();
        spacers.delete(start);
      }

      // What is left is already in order, so each new element goes before the next one that stayed.
      let next = end;

      for (const element of order.reverse()) {
        if (element.nextSibling !== next) next.before(element);

        next = element;
      }

      for (const run of runs) {
        if (run.kind === "spacer") continue;

        for (const [offset, item] of items.slice(run.start, run.end).entries()) {
          const slide = slides.get(item.id);

          if (!slide) continue;

          const index = run.start + offset;
          const span = slideSpan(index, anchors, reach, items.length, contentReach);

          // Peeking neighbours stay on screen. Only the active slide is exposed.
          setAttributes(slide.element, {
            "data-active": index === active ? "true" : "false",
            "aria-hidden": index === active ? null : "true",
          });

          if (span.kind !== "content") {
            slide.photo?.remove();
            slide.photo = null;
            continue;
          }

          const state = {
            active: index === active,
            full: !recipe.decodesAhead || sharp.has(item.id),
          };

          slide.photo ??= mountPhoto(slide.element, item, index, state);
          slide.photo.active.set(state.active);
          slide.photo.full.set(state.full);
        }
      }
    },

    destroy() {
      for (const slide of slides.values()) removeSlide(slide);

      slides.clear();
    },
  };
}
