import type { Cell } from "@useombra/core/live";
import {
  announcementFor,
  createSlideTrack,
  defaultAnnouncement,
  spacerWidth,
  trackReducer,
} from "@useombra/core/slide-track";
import type { TrackAction, TrackSettings, TrackState } from "@useombra/core/slide-track";
import { slideRuns, slideSpan } from "@useombra/core/slide-window";

import { setAttributes } from "./attributes";
import type { Attributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { onChange } from "./on-change";
import { ORDER, OmbraElement } from "./ombra-element";

/** Lets the first and last slides rest in the centre. */
const END = { "aria-hidden": "true", class: "shrink-0 basis-[max(0px,calc(7cqi-1rem))]" };

function create(tag: string, attributes: Attributes): HTMLElement {
  const node = document.createElement(tag);

  setAttributes(node, attributes);

  return node;
}

/** Holds the place of a run of slides too far away to render. */
function sizeSpacer(spacer: HTMLElement, slides: number) {
  setAttributes(spacer, { "data-slides": slides });
  // Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-85).
  spacer.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
}

/** Takes the elements a render no longer keeps off the track. */
function dropFrom<Key>(elements: Map<Key, HTMLElement>, kept: ReadonlySet<HTMLElement>) {
  for (const [key, element] of elements) {
    if (kept.has(element)) continue;

    element.remove();
    elements.delete(key);
  }
}

/**
 * The native scroll-snap track, run by the core's `createSlideTrack`. Its `<template>` holds an
 * `<ombra-slide>` for each item. It copies the ones near view to the page, holds the rest of the
 * track with spacers, and announces the slide it rests on.
 *
 * `mount-reach` is how many slides on each side of the active one, and of the centred one, keep
 * their content: 3 unless it is set.
 */
export class OmbraSlidesElement extends OmbraElement {
  protected override readonly order = ORDER.slides;

  /** Polite text for the slide the track rests on. `position` counts from 1. */
  // Declared only, so a page can set it before the element is defined.
  declare announce?: (itemId: string, position: number, count: number) => string;

  protected mount(gallery: Gallery): MountedPart {
    const { root, viewer } = gallery;
    const reachAsked = Number(this.getAttribute("mount-reach") ?? 3);
    const reach = Number.isInteger(reachAsked) && reachAsked >= 0 ? reachAsked : 3;
    const slides = new Map<string, HTMLElement>();
    const filled = new WeakSet<HTMLElement>();
    const spacers = new Map<number, HTMLElement>();
    let trackState: TrackState = { centredId: null, targetId: null };
    // The open's first frame mounts only the slide the morph lands on, so the tap's frame does
    // little (MAR-599). The boxes are there from the start, since a change to them moves the snap
    // points.
    let opened = false;

    this.dataset.slot = "ombra-track";
    this.addClasses(
      "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
    );
    setAttributes(this, {
      role: "region",
      "aria-roledescription": "carousel",
      "aria-label": this.getAttribute("aria-label") ?? "Photos",
      // It scrolls, so it has to be in the tab order. The dialog handles the arrow keys.
      tabindex: 0,
    });

    const live = create("p", {
      role: "status",
      "data-slot": "ombra-live",
      class: "pointer-events-none sr-only",
    });

    const start = create("div", END);
    const end = create("div", END);

    this.append(live, start, end);

    const sources = new Map<string, HTMLElement>();
    const template = this.querySelector("template");

    for (const source of template?.content.querySelectorAll("ombra-slide") ?? []) {
      const itemId = source.getAttribute("item-id");

      if (itemId !== null) sources.set(itemId, source);
    }

    const settings: Cell<TrackSettings> = {
      current: { reduced: gallery.reduced, reach, positions: new Map() },
    };

    const placed = onChange((itemIds: readonly string[]) => {
      const positions = new Map(itemIds.map((itemId, position) => [itemId, position]));

      settings.current = { ...settings.current, positions };

      return undefined;
    });

    const slideOf = (itemId: string): HTMLElement => {
      const source = sources.get(itemId);

      const slide =
        slides.get(itemId) ??
        (source
          ? document.importNode(source, false)
          : create("ombra-slide", { "item-id": itemId }));

      slides.set(itemId, slide);

      return slide;
    };

    const fill = (itemId: string, slide: HTMLElement) => {
      if (filled.has(slide)) return;

      filled.add(slide);
      slide.append(
        ...[...(sources.get(itemId)?.childNodes ?? [])].map((node) =>
          document.importNode(node, true),
        ),
      );
    };

    const empty = (slide: HTMLElement) => {
      if (filled.delete(slide)) slide.replaceChildren();
    };

    const paint = () => {
      const { itemIds, activeId } = gallery.state;

      settings.current = { ...settings.current, reduced: gallery.reduced };
      placed.set(itemIds);

      const anchors = [activeId, trackState.centredId, trackState.targetId].map((itemId) =>
        itemId === null ? -1 : (settings.current.positions.get(itemId) ?? -1),
      );

      const order: HTMLElement[] = [];
      const near: [string, HTMLElement, number][] = [];

      for (const run of slideRuns(anchors, reach, itemIds.length)) {
        if (run.kind === "spacer") {
          const spacer =
            spacers.get(run.start) ??
            create("div", {
              "aria-hidden": "true",
              "data-slot": "ombra-slide-spacer",
              class: "w-(--ombra-spacer-width) shrink-0",
            });

          sizeSpacer(spacer, run.slides);
          spacers.set(run.start, spacer);
          order.push(spacer);
          continue;
        }

        for (const [offset, itemId] of itemIds.slice(run.start, run.end).entries()) {
          const slide = slideOf(itemId);

          near.push([itemId, slide, run.start + offset]);
          order.push(slide);

          // Peeking neighbours stay on screen. Only the active slide is exposed.
          setAttributes(slide, {
            "data-active": itemId === activeId ? "true" : "false",
            "aria-hidden": itemId === activeId ? null : "true",
          });
        }
      }

      const kept = new Set(order);

      dropFrom(slides, kept);
      dropFrom(spacers, kept);

      // A slide that stays is never moved while the order holds, since that would drop its scroll
      // snap and reload its image. Each new element goes before the next one that stayed.
      let next = end;

      for (const element of order.reverse()) {
        if (element.nextSibling !== next) next.before(element);

        next = element;
      }

      for (const [itemId, slide, position] of near) {
        const span = slideSpan(position, anchors, reach, itemIds.length, opened ? reach : 0);

        if (span.kind === "content") fill(itemId, slide);
        else empty(slide);
      }
    };

    const change = (action: TrackAction): boolean => {
      const next = trackReducer(trackState, action);
      const changed = next !== trackState;

      trackState = next;

      return changed;
    };

    const rested = (itemId: string | null) => {
      const text = announcementFor(
        gallery.state.itemIds,
        itemId,
        this.announce ?? defaultAnnouncement,
      );

      if (text !== "" && live.textContent !== text) live.textContent = text;
    };

    // The track starts on the active slide, so the slides are on the page by now.
    paint();

    const track = createSlideTrack(this, {
      gallery: {
        current: {
          ...root,
          get state() {
            return gallery.state;
          },
        },
      },
      settings,
      hold: viewer.trackHold,
      send: (action) => {
        if (change(action)) gallery.queueRender();
      },
      commit: (action) => {
        if (change(action)) gallery.render();
      },
      rested,
    });

    const unregister = root.registerSlides(track);

    const opening = setTimeout(() => {
      opened = true;
      gallery.queueRender();
    });

    const reordered = onChange((_itemIds: readonly string[]) => {
      track.reordered();

      return undefined;
    });

    const activeChanged = onChange((activeId: string | null) => {
      track.snapToActive(gallery.reduced ? "auto" : "smooth");

      // A change that does not scroll still has one announcement. A swipe waits for its rest.
      if (track.settled() && activeId !== null && track.centred() === activeId) rested(activeId);

      return undefined;
    });

    return {
      paint,
      committed: () => {
        reordered.set(gallery.state.itemIds);
        activeChanged.set(gallery.state.activeId);
      },
      stop: () => {
        clearTimeout(opening);
        unregister();
        track.destroy();

        for (const element of [live, start, ...slides.values(), ...spacers.values(), end]) {
          element.remove();
        }
      },
    };
  }
}
