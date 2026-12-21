"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useDeferredValue,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";

import { imageIn, nearestSlide, restsOnSlide } from "@ombra/core/geometry";
import { initialMediaState, mediaReducer, mediaSize, showsStandIn } from "@ombra/core/media-status";
import { centredLeft, clampScrollLeft } from "@ombra/core/scroll-range";
import {
  centredPosition,
  glideStart,
  slideRuns,
  slideSpan,
  slidesMoved,
} from "@ombra/core/slide-window";

import { useOmbraRoot } from "./ombra-root";
import type { OmbraRootContextValue, OmbraSlidesHandle } from "./ombra-root";
import { useReducedMotion } from "./use-reduced-motion";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

// A scroll with no `scrollend` (older WebKit) counts as rested after this quiet spell.
const SCROLL_REST_MS = 140;

// A smooth navigation glides at most this many slides; a longer one jumps the rest first.
// A smaller mount reach glides less, so the slide it jumps to and its peeking neighbours are
// already mounted.
const GLIDE = 2;

/** Renders the slide at `index` in the root's order, for item `itemId`: an `OmbraSlide`. */
export type OmbraSlideRenderer = (index: number, itemId: string) => ReactNode;

export type OmbraSlidesProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  /**
   * The slides: `OmbraSlide` elements, one per item, or a function that renders the slide for
   * one item from its index and ID. The track calls the function only for the slides near
   * view, and holds the rest of the track with spacers, so a large collection is never mapped
   * to slide elements. A slide it already rendered is reused while its index and the function
   * stay the same, so pass a stable function (`useCallback`) to keep a swipe from re-rendering
   * the slides that stay in the window.
   */
  children?: ReactNode | OmbraSlideRenderer;
  /**
   * Polite text for the slide the track has rested on. `position` is one-based.
   * Without it, the announcement is `Image N of M`.
   */
  announce?: (itemId: string, position: number, count: number) => string;
  /**
   * How many slides on each side of the active one, and of the one the track is centred on,
   * keep their content mounted. One more slide on each side keeps an empty box, and slides
   * further away are not rendered: spacers of the same length hold their place, so scrolling
   * and snapping are unchanged. Defaults to 3. The viewer's first frame mounts only the active
   * slide's content, and the rest of the reach mounts in the render right after. A slide
   * mounts a few positions before it scrolls into view, so its media should show something
   * cheap at once, such as a thumbnail; without one, pass `Infinity` to mount every slide.
   */
  mountReach?: number;
};

export type OmbraSlideProps = useRender.ComponentProps<"div"> & {
  /** The item this slide shows. It matches the trigger's `itemId`, not a position. */
  itemId: string;
};

export type OmbraMediaProps = useRender.ComponentProps<"div"> & {
  /**
   * Intrinsic width of the media, in any unit that shares a ratio with `height`. Give both
   * to reserve the box before the image loads; without them, the trigger thumbnail's natural
   * size is used until the image loads, then the image's.
   */
  width?: number | undefined;
  /** Intrinsic height of the media. */
  height?: number | undefined;
};

const SlideContext = createContext<string | null>(null);

type SlideWindow = {
  reach: number;
  /** How far content mounts, up to `reach`; the boxes and spacers always follow `reach`. */
  contentReach: number;
  /** Each item's position in the root's order. */
  positions: ReadonlyMap<string, number>;
  /** The positions of the active item, the centred slide and a navigation's destination, or -1. */
  anchors: readonly number[];
  activeId: string | null;
};

/**
 * What each slide in the track reads. Slides subscribe to their own span and active flag rather
 * than to the root's state, so a change re-renders only the slides it changes, not thousands.
 */
type SlideTrack = {
  registerSlide: OmbraRootContextValue["registerSlide"];
  subscribe: (listener: () => void) => () => void;
  /** `content`, `box`, `none`, or `spacer:N` for the first slide of a run of N far slides. */
  span: (itemId: string) => string;
  active: (itemId: string) => boolean;
};

const SlideTrackContext = createContext<SlideTrack | null>(null);

/** A run of far slides, as long as the slides and gaps it stands in for. */
function spacerWidth(slides: number): string {
  return `calc(${slides} * var(--ombra-slide-width, 86cqi) + ${slides - 1} * var(--ombra-slide-gap, 1rem))`;
}

/**
 * Far from view, a run of slides is one spacer of the same length, so a large gallery holds
 * only a few slide elements and the track keeps its scroll extent (MAR-580). The length goes
 * through CSSOM, which a strict style CSP allows, not a `style` prop (MAR-85).
 */
function FarSlides({ slides }: { slides: number }) {
  return (
    <div
      ref={(node) => {
        node?.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
      }}
      aria-hidden="true"
      data-slot="ombra-slide-spacer"
      data-slides={slides}
      className="w-(--ombra-spacer-width) shrink-0"
    />
  );
}

/** A slide the track rendered from its index, kept while its index and renderer stay the same. */
type RenderedSlide = { index: number; render: OmbraSlideRenderer; node: ReactNode };

/** The window's slides and spacers, and the slides rendered for them, to reuse next render. */
type WindowedSlides = { slides: ReactNode[]; rendered: Map<string, RenderedSlide> };

/** The item of the `OmbraSlide` a part is rendered in. Throws outside a slide. */
export function useSlideItem(part: string): string {
  const itemId = useContext(SlideContext);

  if (itemId === null) throw new Error(`<${part}> must be rendered inside <OmbraSlide>.`);

  return itemId;
}

/** The spacers let the first and last slides rest in the centre. */
const SPACER = "shrink-0 basis-[max(0px,calc(7cqi-1rem))]";

type LiveState = { text: string };

type LiveAction = { type: "announced"; text: string };

function liveReducer(state: LiveState, action: LiveAction): LiveState {
  if (action.text === "" || action.text === state.text) return state;

  return { text: action.text };
}

/**
 * What the mounted window follows besides the active item: the slide nearest the track's
 * centre, and the destination of a navigation still on its way, so it loads meanwhile.
 */
type TrackState = { centredId: string | null; targetId: string | null };

type TrackAction =
  | { type: "track-scrolled"; itemId: string | null }
  | { type: "navigation-started"; itemId: string }
  | { type: "track-settled" };

function trackReducer(state: TrackState, action: TrackAction): TrackState {
  switch (action.type) {
    case "track-scrolled":
      if (action.itemId === null || action.itemId === state.centredId) return state;

      return { ...state, centredId: action.itemId };
    case "navigation-started":
      if (action.itemId === state.targetId) return state;

      return { ...state, targetId: action.itemId };
    case "track-settled":
      if (state.targetId === null) return state;

      return { ...state, targetId: null };
  }
}

function defaultAnnouncement(_itemId: string, position: number, count: number): string {
  return `Image ${position} of ${count}`;
}

function announcementFor(
  itemIds: readonly string[],
  itemId: string | null,
  announce: (itemId: string, position: number, count: number) => string,
): string {
  if (itemId === null) return "";

  const index = itemIds.indexOf(itemId);

  if (index < 0) return "";

  return announce(itemId, index + 1, itemIds.length);
}

/**
 * The window's slides, from a renderer, and one spacer per run of far slides, in track order and
 * flat, so a slide keeps its key's place as the runs around it change. Each slide still reads its
 * own span, so one just outside the content reach keeps only its box. A slide rendered last time
 * at the same index by the same renderer is the same element, which React skips.
 */
function windowedSlides(
  render: OmbraSlideRenderer,
  anchors: readonly number[],
  reach: number,
  itemIds: readonly string[],
  kept: ReadonlyMap<string, RenderedSlide>,
): WindowedSlides {
  const rendered = new Map<string, RenderedSlide>();

  const slides = slideRuns(anchors, reach, itemIds.length).flatMap((run) => {
    if (run.kind === "spacer")
      return [<FarSlides key={`spacer:${run.start}`} slides={run.slides} />];

    return itemIds.slice(run.start, run.end).map((itemId, offset) => {
      const index = run.start + offset;
      const last = kept.get(itemId);

      const slide =
        last?.index === index && last.render === render
          ? last
          : { index, render, node: render(index, itemId) };

      rendered.set(itemId, slide);

      return <Fragment key={`slide:${itemId}`}>{slide.node}</Fragment>;
    });
  });

  return { slides, rendered };
}

/**
 * The native scroll-snap track. The active item follows the slide nearest the centre as the
 * track scrolls, so a smooth navigation publishes each slide it passes rather than jumping to
 * the destination. When the track rests on a slide a controlled parent refused, it glides back
 * to the active one.
 */
export function OmbraSlides({
  ref,
  className,
  render,
  children,
  announce,
  mountReach = 3,
  ...props
}: OmbraSlidesProps) {
  const root = useOmbraRoot();
  const reduced = useReducedMotion();
  const rootRef = useRef(root);
  const reducedRef = useRef(reduced);
  const reachRef = useRef(mountReach);
  const handleRef = useRef<OmbraSlidesHandle | null>(null);
  const snapRef = useRef<((behavior: ScrollBehavior, relaid?: boolean) => void) | null>(null);
  const holdPlaceRef = useRef<(() => void) | null>(null);
  const announceRef = useRef(announce ?? defaultAnnouncement);

  const [{ text }, sendLive] = useReducerWithBailout(liveReducer, {
    text: announcementFor(root.state.itemIds, root.state.activeId, announce ?? defaultAnnouncement),
  });

  const sendLiveRef = useRef(sendLive);

  const [track, sendTrack] = useReducerWithBailout(trackReducer, {
    centredId: null,
    targetId: null,
  });

  const sendTrackRef = useRef(sendTrack);
  const positionsRef = useRef<ReadonlyMap<string, number>>(new Map());

  useInsertionEffect(() => {
    rootRef.current = root;
    reducedRef.current = reduced;
    reachRef.current = mountReach;
    announceRef.current = announce ?? defaultAnnouncement;
    sendLiveRef.current = sendLive;
    sendTrackRef.current = sendTrack;
  });

  const bind = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;

    let settled = true;
    let target: string | null = null;
    // Gliding to the item the root already has active: a parent's choice, or back from a
    // slide it refused. The slides passed on the way are not choices, so none is asked for.
    let gliding = false;
    let timer = 0;
    let answerTimer = 0;
    // Where the track was at its last scroll event. A scroll moves `scrollLeft` at once but
    // reports it only at the next frame, which a busy main thread can delay (MAR-461). Unknown
    // until the first scroll: reading it here, on a track just inserted, would lay out the
    // whole viewer before its other parts have written, and the open's frame would lay it out
    // twice (MAR-599).
    let reported: number | null = null;
    // The slide nearest the centre at the last scroll event, its centre's offset before the
    // track's, on screen, and `scrollLeft` then. Unknown until the first scroll.
    let anchor: { itemId: string; offset: number; left: number } | null = null;
    // Fingers on the track, and whether snapping waits for them to lift (see `holdPlace`).
    let touches = 0;
    let unsnapped = false;
    const hold = () => rootRef.current.trackHoldRef.current?.() ?? "free";

    const announceSettled = (itemId: string | null) => {
      const current = rootRef.current;

      sendLiveRef.current({
        type: "announced",
        text: announcementFor(current.state.itemIds, itemId, announceRef.current),
      });
    };

    // Spacers stand in for far slides, so they need the slides' width and the track's gap.
    // Both are used values, unaffected by a pull's scale, and follow the track's size.
    const measure = () => {
      const slide = node.querySelector<HTMLElement>("[data-slot=ombra-slide]");
      const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
      const width = slide ? Number.parseFloat(getComputedStyle(slide).width) : Number.NaN;

      node.style.setProperty("--ombra-slide-gap", `${gap}px`);

      // A track not laid out yet has no width to give. Its first resize measures it.
      if (width > 0) node.style.setProperty("--ombra-slide-width", `${width}px`);
    };

    const resized = new ResizeObserver(measure);

    measure();
    resized.observe(node);

    // Right to left, slide order runs against `scrollLeft`.
    const sense = () => (getComputedStyle(node).direction === "rtl" ? -1 : 1);

    /**
     * The slide in view nearest the centre, its position, and the pixels from one slide's
     * centre to the next, on screen like its offset, so a pull's scale cancels out.
     */
    const nearest = () => {
      const { slide, offset, width } = nearestSlide(node);
      const itemId = slide ? rootRef.current.slideItem(slide) : null;
      const position = itemId === null ? undefined : positionsRef.current.get(itemId);

      if (!slide || itemId === null || position === undefined) return null;

      const laid = Number.parseFloat(getComputedStyle(slide).width);
      const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
      const pitch = laid > 0 ? width * (1 + gap / laid) : 0;

      return { slide, itemId, offset, position, pitch };
    };

    // The centre can fall on a spacer, so it is counted in slides from the nearest one in view.
    const centred = (near = nearest()) => {
      if (!near) return null;

      const { itemIds } = rootRef.current.state;
      const at = centredPosition(near.position, near.offset * sense(), near.pitch, itemIds.length);

      return itemIds[at] ?? null;
    };

    /** Where `scrollLeft` centres an item's slide, counted in slides when it has no element. */
    const leftOf = (itemId: string): number | null => {
      const slide = rootRef.current.slideFor(itemId);

      if (slide) return centredLeft(node, slide);

      const near = nearest();
      const position = positionsRef.current.get(itemId);

      if (!near || position === undefined) return null;

      return clampScrollLeft(
        node,
        centredLeft(node, near.slide) + sense() * (position - near.position) * near.pitch,
      );
    };

    /** Scrolls to an item's slide. Returns whether the track has anywhere to go. */
    const scrollTo = (itemId: string, behavior: ScrollBehavior, jump = false) => {
      const left = leftOf(itemId);

      if (left === null) return false;

      // A long smooth navigation lands a few slides short at once and glides the rest, rather
      // than racing past hundreds of slides that cannot mount in time (MAR-31). The
      // destination's window already holds the slide it lands on.
      if (jump && behavior === "smooth") {
        const glide = Math.max(0, Math.min(GLIDE, Math.floor(reachRef.current) - 1));
        const from = positionsRef.current.get(centred() ?? "") ?? -1;
        const to = positionsRef.current.get(itemId) ?? -1;
        const leadId = rootRef.current.state.itemIds[glideStart(from, to, glide)];
        const lead = leadId === undefined ? null : leftOf(leadId);

        // Instant even under a page's `scroll-behavior: smooth`.
        if (lead !== null && from >= 0) node.scrollTo({ left: lead, behavior: "instant" });
      }

      // The jump moved the track, so the destination is measured again.
      const destination = leftOf(itemId) ?? left;
      const moves = Math.abs(destination - node.scrollLeft) >= 1;

      node.scrollTo({ left: destination, behavior });
      // Its own writes are not a swipe on its way.
      reported = node.scrollLeft;

      return moves;
    };

    const behavior = (): ScrollBehavior => (reducedRef.current ? "auto" : "smooth");

    const publish = (itemId = centred()) => {
      if (gliding || hold() === "gesture" || itemId === null) return;

      rootRef.current.requestActive(itemId);
    };

    /** Scrolls to the root's active item when the track rests on another slide. */
    const snapToActive = (to: ScrollBehavior, relaid = false) => {
      const activeId = rootRef.current.latestActiveId();

      if (activeId === null || rootRef.current.state.phase !== "open") return;

      // The viewer's own navigation asks for each slide it passes. Those answers are not new
      // choices to scroll to.
      if (hold() !== "free" || (target !== null && !gliding)) return;

      // A new choice during a glide turns it towards that item.
      if (gliding) {
        // Back to the slide it has not left yet: no scroll follows to end the glide.
        if (activeId !== target && !scrollTo(activeId, to)) {
          gliding = false;
          target = null;
        } else {
          target = activeId;
        }

        return;
      }

      // A scroll the track has not reported yet is a new choice on its way: its settle decides,
      // rather than a parent's answer that lands first and drags the track back.
      // A relayout moves the track too, and that is no swipe.
      const unreported = !relaid && reported !== null && Math.abs(node.scrollLeft - reported) >= 1;

      if (!settled || unreported) return;

      const here = centred();

      // A glide stopped a frame late can rest a few pixels past the active slide. Put it back
      // at once, with no glide to wait for: where snapping already holds it, nothing moves.
      if (here === activeId) {
        if (!restsOnSlide(node)) scrollTo(activeId, "instant");

        return;
      }

      // An older answer arriving while the parent still owes one for the slide on screen is
      // not a choice to scroll to. The settle's own snap back runs once that one lapses.
      if (rootRef.current.answerWait(here) > 0) return;

      gliding = to === "smooth";
      target = gliding ? activeId : null;
      scrollTo(activeId, to);
    };

    const settle = () => {
      // A pause in a smooth navigation, from slow frames or an early scrollend, is not its
      // end. Carry on to the destination rather than rest on a slide the track only passed.
      if (target !== null && centred() !== target && scrollTo(target, behavior())) return;

      if (touches === 0) resnap();

      settled = true;
      target = null;
      gliding = false;
      sendTrackRef.current({ type: "track-settled" });
      publish();
      // One announcement for the slide the track rested on, not each slide it passed.
      announceSettled(centred());

      // A controlled parent may keep the active item. Glide back to it once the parent
      // has had its render, rather than rest on a slide it refused. A parent that answers
      // later, such as one that keeps the item in the URL, has until its request lapses.
      const snapBack = () => {
        const wait = rootRef.current.answerWait(centred());

        if (wait > 0) answerTimer = window.setTimeout(snapBack, wait);
        else snapToActive(behavior());
      };

      requestAnimationFrame(() => {
        requestAnimationFrame(snapBack);
      });
    };

    /**
     * Puts the slide the track showed back where it was on screen once the collection changed
     * around it (MAR-582). Items added or removed before it move it by whole slides, which the
     * track scrolls back at once, before the frame paints. What is left is the swipe still on
     * its way, so it stays, and a finger keeps the photo it holds.
     */
    const holdPlace = () => {
      const slide = anchor ? rootRef.current.slideFor(anchor.itemId) : null;

      if (!anchor || !slide) return;

      const box = node.getBoundingClientRect();
      const rect = slide.getBoundingClientRect();
      const offset = box.left + box.width / 2 - (rect.left + rect.width / 2);
      const laid = Number.parseFloat(getComputedStyle(slide).width);
      const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
      // On screen, a pull's scale shrinks the slides; `scrollLeft` counts them unscaled.
      const scale = laid > 0 ? rect.width / laid : 0;
      const from = node.scrollLeft;
      const moving = !settled || target !== null;
      // At rest, or at the end of a track that shrank, the browser moves `scrollLeft` itself to
      // keep a slide in view, so there only what shows on screen counts.
      const atEnd = Math.abs(from) + node.clientWidth >= node.scrollWidth - 1;
      // WebKit scrolls on while the main thread is busy, with no scroll event (MAR-702).
      const scrolled = moving && !atEnd ? (from - anchor.left) * scale : 0;
      const moved = slidesMoved(anchor.offset, offset, (laid + gap) * scale, scrolled);

      if (moved === 0) return;

      // A scroll snaps where it ends, which would undo the part of a swipe already made. Mid-swipe,
      // snapping waits until the finger lifts or the scroll rests.
      if (touches > 0 || moving) {
        node.style.setProperty("scroll-snap-type", "none");
        unsnapped = true;
      }

      // An absolute scroll: Chromium adds a relative one to a smooth scroll's destination.
      node.scrollTo({ left: from + moved * (laid + gap), behavior: "instant" });
      reported = node.scrollLeft;
      // Another change can land before this scroll's event does.
      anchor = {
        itemId: anchor.itemId,
        offset: offset + (reported - from) * scale,
        left: reported,
      };

      // A smooth navigation's scroll stops at the jump. It carries on to its destination.
      if (target !== null) scrollTo(target, behavior());
    };

    const resnap = () => {
      if (!unsnapped) return;

      unsnapped = false;
      node.style.removeProperty("scroll-snap-type");
    };

    const onTouch = (event: TouchEvent) => {
      touches = event.touches.length;

      if (touches === 0) resnap();
    };

    const onScroll = () => {
      settled = false;
      reported = node.scrollLeft;
      window.clearTimeout(timer);
      window.clearTimeout(answerTimer);
      timer = window.setTimeout(settle, SCROLL_REST_MS);

      // The mounted window follows the scroll itself, so a glide or a refused swipe that
      // does not move the active item still finds the slides it passes mounted. It moves in
      // this event, before the frame paints: a render left to a later task can miss frames
      // on a busy main thread, and a fast fling then shows a slide before its media mounts
      // (MAR-395). The window moves only when the centred slide changes, once per slide.
      const near = nearest();
      const itemId = centred(near);

      anchor = near && { itemId: near.itemId, offset: near.offset, left: reported };

      flushSync(() => {
        sendTrackRef.current({ type: "track-scrolled", itemId });
      });
      publish(itemId);
    };

    const onScrollEnd = () => {
      // A finger still on the track has not let go: the scroll that ended is the track's own.
      if (touches > 0) return;

      window.clearTimeout(timer);
      settle();
    };

    const onTrackInput = () => {
      target = null;
      gliding = false;
    };

    const handle: OmbraSlidesHandle = {
      element: node,
      settled: () => settled,
      navigationTarget: () => target,
      centred,
      scrollTo,
      navigate: (itemId, to) => {
        if (itemId === rootRef.current.latestActiveId() && target === null) return;

        target = to === "smooth" ? itemId : null;
        gliding = false;

        // The destination's window mounts before the scroll: a scroll lands on the nearest
        // snap point, and a far slide has none until its element exists.
        flushSync(() => {
          sendTrackRef.current({ type: "navigation-started", itemId });
        });

        // Smooth scrolling publishes the centred slide as it moves. Selecting the
        // destination now would flash its border before the first scroll event.
        if (to !== "smooth") rootRef.current.requestActive(itemId);

        scrollTo(itemId, to, true);
      },
      settle: () => {
        const itemId = centred();
        const slide = itemId === null ? null : rootRef.current.slideFor(itemId);

        slide?.scrollIntoView({ inline: "center", block: "nearest", behavior: behavior() });

        if (itemId !== null) rootRef.current.requestActive(itemId);
      },
    };

    node.addEventListener("scroll", onScroll, { passive: true });
    node.addEventListener("scrollend", onScrollEnd);
    node.addEventListener("wheel", onTrackInput, { passive: true });
    node.addEventListener("pointerdown", onTrackInput, { passive: true });
    node.addEventListener("touchstart", onTouch, { passive: true });
    node.addEventListener("touchend", onTouch, { passive: true });
    node.addEventListener("touchcancel", onTouch, { passive: true });
    handleRef.current = handle;
    snapRef.current = snapToActive;
    holdPlaceRef.current = holdPlace;

    // A browser snaps a new track to the nearest slide it has, which can be far from the
    // active one when far slides are spacers. Start on the active slide instead, before any
    // scroll event can ask for that other one.
    const opening = rootRef.current.latestActiveId();
    const start = opening === null ? null : leftOf(opening);

    if (start !== null) {
      node.scrollTo({ left: start, behavior: "instant" });
      reported = node.scrollLeft;
    }

    const unregister = rootRef.current.registerSlides(handle);

    return () => {
      unregister();
      resized.disconnect();
      handleRef.current = null;
      snapRef.current = null;
      holdPlaceRef.current = null;
      node.removeEventListener("scroll", onScroll);
      node.removeEventListener("scrollend", onScrollEnd);
      node.removeEventListener("wheel", onTrackInput);
      node.removeEventListener("pointerdown", onTrackInput);
      node.removeEventListener("touchstart", onTouch);
      node.removeEventListener("touchend", onTouch);
      node.removeEventListener("touchcancel", onTouch);
      window.clearTimeout(timer);
      window.clearTimeout(answerTimer);
    };
  }, []);

  // A change to the collection moves the slides under the track: the slide on screen stays
  // where it is, even mid-swipe, and at rest the track goes back to the active slide, as after a
  // reorder or a removal. Keyed on the order, not the array: a new array with the same IDs
  // moves nothing.
  const order = root.state.itemIds.join("\n");

  useLayoutEffect(() => {
    holdPlaceRef.current?.();
    snapRef.current?.("auto", true);
  }, [order]);

  // A controlled parent can choose another item while the viewer is open.
  const { activeId } = root.state;

  useLayoutEffect(() => {
    snapRef.current?.(reducedRef.current ? "auto" : "smooth");

    const handle = handleRef.current;

    // A change that does not scroll, such as opening on the slide already centred,
    // still has one announcement. A swipe waits for settle instead.
    if (handle?.settled() && activeId !== null && handle.centred() === activeId) {
      sendLiveRef.current({
        type: "announced",
        text: announcementFor(rootRef.current.state.itemIds, activeId, announceRef.current),
      });
    }
  }, [activeId]);

  const { itemIds } = root.state;

  const positions = useMemo(
    () => new Map(itemIds.map((itemId, index) => [itemId, index])),
    [itemIds],
  );

  useInsertionEffect(() => {
    positionsRef.current = positions;
  });

  // The open's first frame mounts only the slide the morph lands on. Its neighbours mount in
  // a render of their own right after, while the morph flies on the compositor, so the tap's
  // frame does not also build them (MAR-599). Their boxes are there from the start: the window's
  // boxes and spacers follow `mountReach` at once, since a change to them moves the snap points,
  // and WebKit then snaps the track to another slide.
  const contentReach = useDeferredValue(mountReach, 0);

  const slideWindow = useMemo<SlideWindow>(() => {
    const at = (itemId: string | null) => (itemId === null ? -1 : (positions.get(itemId) ?? -1));

    return {
      reach: mountReach,
      contentReach,
      positions,
      anchors: [at(activeId), at(track.centredId), at(track.targetId)],
      activeId,
    };
  }, [mountReach, contentReach, positions, activeId, track.centredId, track.targetId]);

  // Slides rendered in this pass read the new window at once; the rest hear of it below.
  const windowRef = useRef(slideWindow);
  const listenersRef = useRef(new Set<() => void>());

  // Slides rendered in this same pass read the window through `span` while they render, so it
  // has to be current before they do; an effect would hand them the last render's window.
  // eslint-disable-next-line react-hooks/refs
  windowRef.current = slideWindow;

  const { registerSlide } = root;

  const slideTrack = useMemo<SlideTrack>(
    () => ({
      registerSlide,
      subscribe: (listener) => {
        listenersRef.current.add(listener);

        return () => {
          listenersRef.current.delete(listener);
        };
      },
      span: (itemId) => {
        const { positions: at, anchors, reach, contentReach: content } = windowRef.current;
        const span = slideSpan(at.get(itemId) ?? -1, anchors, reach, at.size, content);

        return span.kind === "spacer" ? `spacer:${span.slides}` : span.kind;
      },
      active: (itemId) => windowRef.current.activeId === itemId,
    }),
    [registerSlide],
  );

  useLayoutEffect(() => {
    for (const listener of listenersRef.current) listener();
  }, [slideWindow]);

  // Rendered from item IDs, the track asks only for the window's slides (MAR-581).
  const renderedRef = useRef<ReadonlyMap<string, RenderedSlide>>(new Map());
  let slides: ReactNode = null;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the public children contract is slide elements or a slide renderer, as React's own render props are.
  if (typeof children === "function") {
    // The cache only hands back elements the same renderer made for the same slide, so a render
    // React discards leaves nothing wrong in it, and keeping it in render lets React skip them.
    // eslint-disable-next-line react-hooks/refs
    const kept = renderedRef.current;
    const windowed = windowedSlides(children, slideWindow.anchors, mountReach, itemIds, kept);

    // eslint-disable-next-line react-hooks/refs
    renderedRef.current = windowed.rendered;
    slides = windowed.slides;
  } else {
    slides = children;
  }

  const named = props["aria-label"] != null || props["aria-labelledby"] != null;

  const carousel = {
    "data-slot": "ombra-track",
    ...props,
    role: "region",
    "aria-roledescription": "carousel",
    // The track scrolls, so it has to be in the tab order. Arrow keys still change
    // slides: the dialog handles them and prevents the native scroll.
    tabIndex: 0,
    className: cn(
      // Each slide is 86% of the track, so its neighbours peek in from both sides.
      // `isolate` keeps the active slide's raise inside the track, under the chrome.
      "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
      className,
    ),
    children: (
      <>
        {/* role=status is the polite live region. Its text changes once per rested slide. */}
        <p role="status" data-slot="ombra-live" className="pointer-events-none sr-only">
          {text}
        </p>
        <div aria-hidden="true" className={SPACER} />
        <SlideTrackContext.Provider value={slideTrack}>{slides}</SlideTrackContext.Provider>
        <div aria-hidden="true" className={SPACER} />
      </>
    ),
  };

  if (!named) carousel["aria-label"] = "Photos";

  // useRender merges the local and caller refs, including React 19 ref cleanups.
  return useRender({
    render,
    ref: [bind, ref ?? null],
    props: carousel,
  });
}

/**
 * One item's snap box. It keeps its size while the viewer is pulled or a photo is zoomed, so
 * the track never re-snaps under a gesture. Captions and other markup go inside it as children.
 *
 * Never transform the slide itself: browsers take snap positions from the transformed box,
 * so a scale or translate here moves the snap point. Animate the children instead.
 */
export function OmbraSlide(props: OmbraSlideProps) {
  const track = useContext(SlideTrackContext);

  // Outside `OmbraSlides` there is no window, and the content stays.
  return track ? <TrackedSlide track={track} {...props} /> : <LooseSlide {...props} />;
}

function TrackedSlide({ track, ...props }: OmbraSlideProps & { track: SlideTrack }) {
  const { itemId } = props;

  const span = useSyncExternalStore(
    track.subscribe,
    () => track.span(itemId),
    () => track.span(itemId),
  );

  const active = useSyncExternalStore(
    track.subscribe,
    () => track.active(itemId),
    () => track.active(itemId),
  );

  if (span === "none") return null;

  if (span.startsWith("spacer:"))
    return <FarSlides slides={Number(span.slice("spacer:".length))} />;

  // Just outside the window, the slide keeps its box and drops its content, so a swipe always
  // has a snap point to land on.
  return (
    <SlideBox
      {...props}
      active={active}
      mounted={span === "content"}
      registerSlide={track.registerSlide}
    />
  );
}

function LooseSlide(props: OmbraSlideProps) {
  const { registerSlide, state } = useOmbraRoot();

  return (
    <SlideBox
      {...props}
      active={state.activeId === props.itemId}
      mounted
      registerSlide={registerSlide}
    />
  );
}

function SlideBox({
  itemId,
  ref,
  className,
  render,
  children,
  active,
  mounted,
  registerSlide,
  ...props
}: OmbraSlideProps & {
  active: boolean;
  mounted: boolean;
  registerSlide: OmbraRootContextValue["registerSlide"];
}) {
  const register = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;

      return registerSlide({ itemId, element });
    },
    [itemId, registerSlide],
  );

  return (
    <SlideContext.Provider value={itemId}>
      {useRender({
        render,
        ref: [register, ref ?? null],
        props: {
          "data-slot": "ombra-slide",
          "data-active": active ? "true" : "false",
          role: "group",
          "aria-roledescription": "slide",
          ...props,
          // Peeking neighbours stay on screen. Only the active slide is exposed.
          "aria-hidden": active ? undefined : true,
          children: mounted ? children : null,
          className: cn(
            // A size container, so the media inside can fit itself to the slide. Size
            // containment makes each slide a stacking context, painted in DOM order, so the
            // active one is raised: a zoomed photo spreads over the peeking neighbours, and
            // the next slide would otherwise paint on top of it.
            "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1",
            // A zoomed photo shows alone: its neighbours fade out until it returns to its
            // fitted size, or a pan past its edge hands off to one of them (MAR-163).
            "transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0",
            className,
          ),
        },
      })}
    </SlideContext.Provider>
  );
}

/**
 * The full-size media a morph lands on. It sizes itself to the largest box of its intrinsic
 * ratio that fits its parent's size container, centred, which is where the open morph ends
 * and the close morph leaves from. Any image renderer inside it works: a native `img`,
 * Next.js `Image`, a `picture`. The first `<img>` inside receives a decoded source when a
 * swipe catches it still loading, and its loads and errors set `data-status`.
 *
 * Without `width` and `height`, the media takes the image's natural size once it loads. Until
 * then it takes the size of its trigger's loaded thumbnail, or stays transparent when there is
 * none, so it never paints at a guessed size and jumps.
 *
 * `OmbraSlide` is a size container, so media directly in a slide fills it. Beside a caption,
 * give the media a parent of its own with `container-type: size` that centres it.
 */
export function OmbraMedia({ width, height, ref, className, render, ...props }: OmbraMediaProps) {
  const itemId = useSlideItem("OmbraMedia");
  const { registerMedia, triggerFor } = useOmbraRoot();
  const [media, sendMedia] = useReducerWithBailout(mediaReducer, initialMediaState);
  const size = mediaSize(width, height, media);
  const measuring = width === undefined || height === undefined;

  // Media that measures itself borrows the size of the thumbnail it opens from, which is
  // already on the page, so an open before the full image loads still has a box to land on.
  useLayoutEffect(() => {
    if (!measuring) return;

    const thumbnail = imageIn(triggerFor(itemId)?.media ?? null);

    if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
      sendMedia({
        type: "thumbnail-measured",
        width: thumbnail.naturalWidth,
        height: thumbnail.naturalHeight,
      });
    }
  }, [measuring, itemId, triggerFor, sendMedia]);
  const sizeWidth = size?.width;
  const sizeHeight = size?.height;

  const register = useCallback(
    (element: HTMLElement | null) => {
      // A morph needs the size, so media still measuring itself is not a landing yet.
      if (!element || sizeWidth === undefined || sizeHeight === undefined) return;

      return registerMedia({ itemId, element, width: sizeWidth, height: sizeHeight });
    },
    [itemId, sizeWidth, sizeHeight, registerMedia],
  );

  // Follows the node itself, so a `render` that swaps the element listens on the new one.
  const listen = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;

      const report = (image: HTMLImageElement) => {
        if (image.naturalWidth > 0 && showsStandIn(image)) {
          sendMedia({ type: "thumbnail-shown" });
        } else if (image.naturalWidth > 0) {
          sendMedia({
            type: "image-loaded",
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
        } else if (image.getAttribute("src") || image.getAttribute("srcset")) {
          sendMedia({ type: "image-failed" });
        }
      };

      // A cached image can finish before this listens, and a node that replaces another
      // may still be loading its own.
      const image = imageIn(element);

      if (image?.complete) report(image);
      else if (image) sendMedia({ type: "image-pending" });

      // Load and error do not bubble, so listen while they pass down to the image. A failed
      // image has no natural width, so `report` tells the two apart.
      const settled = (event: Event) => {
        const target = imageIn(element);

        if (target && event.target === target) report(target);
      };

      element.addEventListener("load", settled, true);
      element.addEventListener("error", settled, true);

      return () => {
        element.removeEventListener("load", settled, true);
        element.removeEventListener("error", settled, true);
      };
    },
    [sendMedia],
  );

  const hidden = size === null && media.status !== "error";
  const ratio = size ? size.width / size.height : 1;

  // The ratio goes through CSSOM, which a strict style CSP allows, rather than a `style` prop
  // (MAR-593). A new ratio makes a new callback, so React writes it before the frame paints.
  const fit = useCallback(
    (element: HTMLElement | null) => {
      element?.style.setProperty("--ombra-media-ratio", `${ratio}`);
    },
    [ratio],
  );

  return useRender({
    render,
    ref: [fit, register, listen, ref ?? null],
    props: {
      "data-slot": "ombra-media",
      "data-status": media.status,
      ...props,
      className: cn(
        // m-auto centres it in a flex parent, which is where the morph expects it. It fits
        // the slide at its ratio: as wide as the slide, or as tall, whichever is smaller.
        "relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain",
        hidden && "opacity-0",
        // Media that measures itself fades in once its size is known.
        measuring && "transition-opacity duration-200 ease-out motion-reduce:transition-none",
        className,
      ),
    },
  });
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
