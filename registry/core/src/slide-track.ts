import type { GalleryState } from "./gallery-state";
import { nearestSlide, restsOnSlide } from "./geometry";
import type { Live } from "./live";
import { afterUpdate } from "./morph";
import { centredLeft, clampScrollLeft } from "./scroll-range";
import { centredPosition, glideStart, inSlideWindow, slidesMoved } from "./slide-window";

// A scroll with no `scrollend` (older WebKit) counts as rested after this quiet spell.
const SCROLL_REST_MS = 140;

// A smooth navigation glides at most this many slides; a longer one jumps the rest first.
// A smaller mount reach glides less, so the slide it jumps to and its peeking neighbours are
// already mounted.
const GLIDE = 2;

/**
 * What the mounted window follows besides the active item: the slide nearest the track's
 * centre, and the destination of a navigation still on its way, so it loads meanwhile.
 */
export type TrackState = { centredId: string | null; targetId: string | null };

export type TrackAction =
  | { type: "track-scrolled"; itemId: string | null }
  | { type: "navigation-started"; itemId: string; centredId?: string | null }
  | { type: "track-settled" };

export function trackReducer(state: TrackState, action: TrackAction): TrackState {
  switch (action.type) {
    case "track-scrolled":
      if (action.itemId === null || action.itemId === state.centredId) return state;

      return { ...state, centredId: action.itemId };

    case "navigation-started": {
      const centredId = action.centredId ?? state.centredId;

      if (action.itemId === state.targetId && centredId === state.centredId) return state;

      return { centredId, targetId: action.itemId };
    }

    case "track-settled":
      if (state.targetId === null) return state;

      return { ...state, targetId: null };
  }
}

/** The polite text for a slide, unless the consumer writes its own. */
export function defaultAnnouncement(_itemId: string, position: number, count: number): string {
  return `Image ${position} of ${count}`;
}

/** What the live region says for the slide the track rests on, or nothing when it is gone. */
export function announcementFor(
  itemIds: readonly string[],
  itemId: string | null,
  announce: (itemId: string, position: number, count: number) => string,
): string {
  if (itemId === null) return "";

  const index = itemIds.indexOf(itemId);

  if (index < 0) return "";

  return announce(itemId, index + 1, itemIds.length);
}

/** A run of far slides, as long as the slides and gaps it stands in for. */
export function spacerWidth(slides: number): string {
  return `calc(${slides} * var(--ombra-slide-width, 86cqi) + ${slides - 1} * var(--ombra-slide-gap, 1rem))`;
}

/**
 * What holds the track still. A zoom gesture owns its scroll position, so the track neither
 * publishes nor snaps; a zoomed photo only stops the snap back to the active item.
 */
export type TrackHold = "free" | "gesture" | "zoomed";

/** The gallery as the track reads it. Each call answers for what is on the page now. */
export type TrackGallery = {
  state: Pick<GalleryState, "phase" | "itemIds">;
  latestActiveId: () => string | null;
  /** Asks to make an item active. A controlled parent can refuse. */
  requestActive: (itemId: string) => void;
  /** How many milliseconds a parent still has to answer for this item. */
  answerWait: (itemId: string | null) => number;
  slideFor: (itemId: string) => HTMLElement | null;
  slideItem: (slide: Element) => string | null;
};

export type TrackSettings = {
  reduced: boolean;
  /** How many slides on each side of the active one keep their content mounted. */
  reach: number;
  /** Each item's position in the gallery's order. */
  positions: ReadonlyMap<string, number>;
};

export type SlideTrackOptions = {
  gallery: Live<TrackGallery>;
  settings: Live<TrackSettings>;
  hold: () => TrackHold;
  /** Changes the track's state (`trackReducer`). The layer may render it whenever it next does. */
  send: (action: TrackAction) => void;
  /**
   * Changes the track's state and shows the slides it mounts before it returns, as React's
   * `flushSync` does, or before its promise settles, as after Vue's `nextTick`. Before the frame
   * paints, in either case: a fast fling would otherwise show a slide with no photo.
   */
  commit: (action: TrackAction) => void | Promise<void>;
  /** The track came to rest on an item, to announce it. */
  rested: (itemId: string | null) => void;
};

/** The slide track, as the rest of the viewer drives it. */
export type SlidesHandle = {
  element: HTMLElement;
  /** False while the track scrolls or snaps. */
  settled: () => boolean;
  /** The item a smooth navigation is heading for, until the track rests or a finger takes it. */
  navigationTarget: () => string | null;
  /** The item whose slide is nearest the track's centre. */
  centred: () => string | null;
  /** Scrolls the track so the item's slide is centred. */
  scrollTo: (itemId: string, behavior: ScrollBehavior) => void;
  /**
   * Goes to an item. A smooth scroll publishes each slide it centres on the way, rather than
   * selecting the destination first.
   */
  navigate: (itemId: string, behavior: ScrollBehavior) => void;
  /** Snaps to the slide nearest the centre and selects it. */
  settle: () => void;
};

export type SlideTrackController = SlidesHandle & {
  /** Scrolls to the active item when the track rests on another. Call it when that item changes. */
  snapToActive: (behavior: ScrollBehavior) => void;
  /**
   * Call it before the frame paints when the collection's order changes. The slide on screen stays
   * where it is, even mid-swipe, and at rest the track goes back to the active slide.
   */
  reordered: () => void;
  destroy: () => void;
};

/**
 * Runs the native scroll-snap track. The active item follows the slide nearest the centre as the
 * track scrolls, so a smooth navigation publishes each slide it passes rather than jumping to
 * the destination. When the track rests on a slide a controlled parent refused, it glides back
 * to the active one. It starts on the active slide.
 */
export function createSlideTrack(
  node: HTMLElement,
  { gallery, settings, hold, send, commit, rested }: SlideTrackOptions,
): SlideTrackController {
  let settled = true;
  let target: string | null = null;
  // How far a resumed navigation still had to go, and whether it has already jumped (see `resume`).
  let closest = Number.POSITIVE_INFINITY;
  let jumped = false;
  // The centred slide the mounted window follows, or null when the next scroll event sets it.
  let followed: string | null = null;
  // Gliding to the item the root already has active: a parent's choice, or back from a
  // slide it refused. The slides passed on the way are not choices, so none is asked for.
  let gliding = false;
  let timer = 0;
  let answerTimer = 0;
  let frame = 0;
  // Where the track was at its last scroll event. A scroll moves `scrollLeft` at once but
  // reports it only at the next frame, which a busy main thread can delay (MAR-461). Unknown
  // until the first scroll: reading it here, on a track just inserted, would lay out the
  // whole viewer before its other parts have written, and the open's frame would lay it out
  // twice (MAR-599).
  let reported: number | null = null;
  // The slide nearest the centre at the last scroll event, its position, and its centre's offset
  // before the track's, on screen. Unknown until the first scroll.
  let anchor: { itemId: string; position: number; offset: number } | null = null;
  // Fingers on the track, and whether snapping waits for them to lift (see `holdPlace`).
  let touches = 0;
  let unsnapped = false;
  // Where a navigation goes once its slides have mounted. Until then the track must neither
  // scroll there nor rest: both would act on slides that do not exist yet.
  let pending: string | null = null;
  // Counts the navigations and whatever ends them, so a render that lands late scrolls nowhere.
  let turn = 0;

  const headFor = (itemId: string | null) => {
    if (itemId === target) return;

    target = itemId;
    closest = Number.POSITIVE_INFINITY;
    jumped = false;
  };

  const dropPending = () => {
    turn += 1;
    pending = null;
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
    const itemId = slide ? gallery.current.slideItem(slide) : null;
    const position = itemId === null ? undefined : settings.current.positions.get(itemId);

    if (!slide || itemId === null || position === undefined) return null;

    const laid = Number.parseFloat(getComputedStyle(slide).width);
    const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
    const pitch = laid > 0 ? width * (1 + gap / laid) : 0;

    return { slide, itemId, offset, position, pitch };
  };

  // The centre can fall on a spacer, so it is counted in slides from the nearest one in view.
  const centred = (near = nearest()) => {
    if (!near) return null;

    const { itemIds } = gallery.current.state;
    const at = centredPosition(near.position, near.offset * sense(), near.pitch, itemIds.length);

    return itemIds[at] ?? null;
  };

  /** Where `scrollLeft` centres an item's slide, counted in slides when it has no element. */
  const leftOf = (itemId: string): number | null => {
    const slide = gallery.current.slideFor(itemId);

    if (slide) return centredLeft(node, slide);

    const near = nearest();
    const position = settings.current.positions.get(itemId);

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
      const glide = Math.max(0, Math.min(GLIDE, Math.floor(settings.current.reach) - 1));
      const from = settings.current.positions.get(centred() ?? "") ?? -1;
      const to = settings.current.positions.get(itemId) ?? -1;
      const leadId = gallery.current.state.itemIds[glideStart(from, to, glide)];
      const lead = leadId === undefined ? null : leftOf(leadId);

      // Instant even under a page's `scroll-behavior: smooth`.
      if (lead !== null && from >= 0) {
        node.scrollTo({ left: lead, behavior: "instant" });
        followed = null;
      }
    }

    // The jump moved the track, so the destination is measured again.
    const destination = leftOf(itemId) ?? left;
    const moves = Math.abs(destination - node.scrollLeft) >= 1;

    node.scrollTo({ left: destination, behavior });
    // Its own writes are not a swipe on its way.
    reported = node.scrollLeft;

    return moves;
  };

  const behavior = (): ScrollBehavior => (settings.current.reduced ? "auto" : "smooth");

  const publish = (itemId = centred()) => {
    if (gliding || hold() === "gesture" || itemId === null) return;

    gallery.current.requestActive(itemId);
  };

  /** Scrolls to the root's active item when the track rests on another slide. */
  const snapToActive = (to: ScrollBehavior, relaid = false) => {
    const activeId = gallery.current.latestActiveId();

    if (activeId === null || gallery.current.state.phase !== "open") return;

    // The viewer's own navigation asks for each slide it passes. Those answers are not new
    // choices to scroll to.
    if (hold() !== "free" || pending !== null || (target !== null && !gliding)) return;

    // A new choice during a glide turns it towards that item.
    if (gliding) {
      // Back to the slide it has not left yet: no scroll follows to end the glide.
      if (activeId !== target && !scrollTo(activeId, to)) {
        gliding = false;
        headFor(null);
      } else {
        headFor(activeId);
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
    if (gallery.current.answerWait(here) > 0) return;

    gliding = to === "smooth";
    headFor(gliding ? activeId : null);
    scrollTo(activeId, to);
  };

  /**
   * Carries on to a navigation's destination. A browser can put the track back where the glide
   * began, as Safari on macOS can when the snap points change under it. A smooth retry would then repeat
   * for ever, so one that got no nearer jumps, and the navigation ends if that fails too.
   */
  const resume = (itemId: string) => {
    const left = leftOf(itemId);

    if (left === null || jumped) return false;

    const distance = Math.abs(left - node.scrollLeft);

    // Arrived, within the few pixels a browser rounds to.
    if (distance <= 2) return false;

    jumped = distance > closest - 1;
    closest = distance;

    return scrollTo(itemId, jumped ? "instant" : behavior());
  };

  const settle = () => {
    // A rest frees the destination's slides, so it waits for the navigation to start or end.
    if (pending !== null) {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, SCROLL_REST_MS);

      return;
    }

    // A pause in a smooth navigation, from slow frames or an early scrollend, is not its
    // end. Carry on to the destination rather than rest on a slide the track only passed, or
    // move the window while it still glides.
    if (target !== null && resume(target)) return;

    if (touches === 0) resnap();

    settled = true;
    headFor(null);
    gliding = false;
    followed = centred();
    send({ type: "track-scrolled", itemId: followed });
    send({ type: "track-settled" });
    publish();
    // One announcement for the slide the track rested on, not each slide it passed.
    rested(centred());

    // A controlled parent may keep the active item. Glide back to it once the parent
    // has had its render, rather than rest on a slide it refused. A parent that answers
    // later, such as one that keeps the item in the URL, has until its request lapses.
    const snapBack = () => {
      const wait = gallery.current.answerWait(centred());

      if (wait > 0) answerTimer = window.setTimeout(snapBack, wait);
      else snapToActive(behavior());
    };

    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(snapBack);
    });
  };

  /**
   * Puts the slide the track showed back where it was on screen once the collection changed
   * around it (MAR-582). Items added or removed before it move it by whole slides, which the
   * track scrolls back at once, before the frame paints. What is left is the swipe
   * still on its way, so it stays, and a finger keeps the photo it holds.
   */
  const holdPlace = () => {
    const slide = anchor ? gallery.current.slideFor(anchor.itemId) : null;

    const position = anchor ? settings.current.positions.get(anchor.itemId) : undefined;

    if (!anchor || !slide || position === undefined) return;

    const box = node.getBoundingClientRect();
    const rect = slide.getBoundingClientRect();
    const offset = box.left + box.width / 2 - (rect.left + rect.width / 2);
    const laid = Number.parseFloat(getComputedStyle(slide).width);
    const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
    // On screen, a pull's scale shrinks the slides; `scrollLeft` counts them unscaled.
    const scale = laid > 0 ? rect.width / laid : 0;
    const pitch = (laid + gap) * scale;
    const order = sense();
    const added = position - anchor.position;
    const resting = restsOnSlide(node);

    const moved = slidesMoved(anchor.offset * order, offset * order, pitch, added, resting) * order;

    // Another change can land before the next scroll event.
    anchor = { itemId: anchor.itemId, position, offset: offset + moved * pitch };

    if (moved === 0) return;

    // A scroll snaps where it ends, which would undo the part of a swipe already made. Mid-swipe,
    // snapping waits until the finger lifts or the scroll rests.
    if (touches > 0 || !settled || target !== null) {
      node.style.setProperty("scroll-snap-type", "none");
      unsnapped = true;
    }

    // An absolute scroll: Chromium adds a relative one to a smooth scroll's destination.
    node.scrollTo({ left: node.scrollLeft + moved * (laid + gap), behavior: "instant" });
    reported = node.scrollLeft;

    // A smooth navigation's scroll stops at the jump. It carries on to its destination, which
    // the items added can have moved further away.
    if (target !== null) {
      closest = Number.POSITIVE_INFINITY;
      scrollTo(target, behavior());
    }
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

  /**
   * Whether a glide passes this slide, and its neighbours, inside the window it started with. The
   * window then stays until the track rests: moving it swaps far slides for spacers, which changes
   * the snap points, and a browser can answer that by snapping back to the slide the glide left.
   */
  const glidesInWindow = (itemId: string | null) => {
    if (target === null || followed === null || itemId === null) return false;

    const { positions, reach } = settings.current;
    const at = (id: string) => positions.get(id) ?? -1;

    return (
      at(target) >= 0 &&
      inSlideWindow(at(itemId), [at(followed), at(target)], Math.max(0, reach - 1))
    );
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

    anchor = near && { itemId: near.itemId, position: near.position, offset: near.offset };

    if (!glidesInWindow(itemId)) {
      followed = itemId;
      void commit({ type: "track-scrolled", itemId });
    }

    publish(itemId);
  };

  const onScrollEnd = () => {
    // A finger still on the track has not let go: the scroll that ended is the track's own.
    if (touches > 0) return;

    window.clearTimeout(timer);
    settle();
  };

  const onTrackInput = () => {
    dropPending();
    headFor(null);
    gliding = false;
  };

  node.addEventListener("scroll", onScroll, { passive: true });
  node.addEventListener("scrollend", onScrollEnd);
  node.addEventListener("wheel", onTrackInput, { passive: true });
  node.addEventListener("pointerdown", onTrackInput, { passive: true });
  node.addEventListener("touchstart", onTouch, { passive: true });
  node.addEventListener("touchend", onTouch, { passive: true });
  node.addEventListener("touchcancel", onTouch, { passive: true });

  // A browser snaps a new track to the nearest slide it has, which can be far from the
  // active one when far slides are spacers. Start on the active slide instead, before any
  // scroll event can ask for that other one.
  const opening = gallery.current.latestActiveId();
  const start = opening === null ? null : leftOf(opening);

  if (start !== null) {
    node.scrollTo({ left: start, behavior: "instant" });
    reported = node.scrollLeft;
  }

  return {
    element: node,
    settled: () => settled,
    navigationTarget: () => pending ?? target,
    centred,
    scrollTo,
    navigate: (itemId, to) => {
      const underway = pending ?? target;

      dropPending();

      // Mid-navigation the track can be off the active slide, so going back to it is a scroll.
      if (itemId === gallery.current.latestActiveId() && underway === null) return;

      const asked = turn;

      pending = itemId;
      followed = centred();

      // The destination's window mounts before the scroll: a scroll lands on the nearest
      // snap point, and a far slide has none until its element exists.
      void afterUpdate(
        () => commit({ type: "navigation-started", itemId, centredId: followed }),
        () => {
          if (asked !== turn) return;

          pending = null;
          headFor(to === "smooth" ? itemId : null);
          gliding = false;

          // Smooth scrolling publishes the centred slide as it moves. Selecting the
          // destination now would flash its border before the first scroll event.
          if (to !== "smooth") gallery.current.requestActive(itemId);

          // The answer to that request may itself have ended this navigation.
          if (asked !== turn) return;

          // Already resting on the active slide: no scroll follows to end the navigation.
          if (!scrollTo(itemId, to, true) && itemId === gallery.current.latestActiveId()) {
            headFor(null);
          }
        },
      );
    },
    settle: () => {
      const itemId = centred();
      const slide = itemId === null ? null : gallery.current.slideFor(itemId);

      slide?.scrollIntoView({ inline: "center", block: "nearest", behavior: behavior() });

      if (itemId !== null) gallery.current.requestActive(itemId);
    },
    snapToActive,
    reordered: () => {
      holdPlace();
      snapToActive("auto", true);
    },
    destroy: () => {
      dropPending();
      cancelAnimationFrame(frame);
      resized.disconnect();
      node.removeEventListener("scroll", onScroll);
      node.removeEventListener("scrollend", onScrollEnd);
      node.removeEventListener("wheel", onTrackInput);
      node.removeEventListener("pointerdown", onTrackInput);
      node.removeEventListener("touchstart", onTouch);
      node.removeEventListener("touchend", onTouch);
      node.removeEventListener("touchcancel", onTouch);
      window.clearTimeout(timer);
      window.clearTimeout(answerTimer);
    },
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
