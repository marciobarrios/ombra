import { listenForCloseInput } from "./close-input";
import { focusReturn } from "./focus-return";
import type { GalleryAction, Phase } from "./gallery-state";
import {
  boxContains,
  boxDistance,
  boxFromRect,
  coverCrop,
  imageIn,
  isRendered,
  mostlyUnclipped,
  mostlyVisible,
  NO_CROP,
  objectPositionOf,
  poseBetween,
  RESTING_POSE,
  revealElement,
  screenBox,
  uncropBox,
} from "./geometry";
import type { Live } from "./live";
import {
  afterUpdate,
  continueAnimation,
  continueFlight,
  flightKeyframes,
  flightRemaining,
  flightVisibleBox,
  MORPH_EASING,
  mountFlight,
  nameSharedElement,
  playFlight,
  readPose,
  readViewTransitionBox,
  rebaseFlight,
  resolveMorphEngine,
  retireFlight,
  runViewTransition,
  skipViewTransition,
  unnameSharedElement,
  viewTransitionFaded,
  viewTransitionRemaining,
  watchLayoutShift,
  watchSettled,
  whenDecoded,
} from "./morph";
import type { Flight } from "./morph";
import { morphFades } from "./morph-fades";
import type { MorphSurface, MorphSurfaces } from "./morph-fades";
import { morphFallbackSnapshot, reportMorphFallback, sessionMorphEngine } from "./morph-fallback";
import { morphPartsAt, opacityOf, restingBox, showDecoded, shownBox } from "./morph-parts";
import type { MorphParts } from "./morph-parts";
import { morphSampler } from "./morph-sample";
import type { SampleSettings } from "./morph-sample";
import { revealAnswer, revealStep, startRevealWait } from "./reveal-wait";
import type { RevealResult } from "./reveal-wait";
import { MORPH_SPRING, normalizeVelocity, springCurve } from "./spring";
import { motionDuration } from "./types";
import type { Box, FlipPose, MorphEngine } from "./types";
import type { PinchOut } from "./zoom";

// The end of a close is a sliver of spring overshoot, moving too little to see. It
// would keep the page locked and read a swipe as a reversal, so a close ends here.
const ARRIVED_PX = 1.5;
const FADED_OPACITY = 0.02;

/** What a close leaves from, read when it starts: a wait for the trigger keeps it. */
type CloseStart = { flick: number; pull: number; scrimFrom: number; popupFrom: number };

/** The rest of an opening morph, running on the real photo after a swipe took over. */
type HeroMorph = { index: number; hero: HTMLElement; animations: Animation[] };

// Placing the track and snapping can land a fraction of a pixel off.
const SWIPE_START_PX = 2;

// How long a landed morph may wait for the photo under it to decode before the
// swap. A cached bitmap is ready within a frame; this only caps a slow network.
const DECODE_WAIT_MS = 120;

/**
 * How much of the backdrop a full pull or a full shrink fades, as the `ombra` item's CSS
 * does for the pull.
 */
const SCRIM_FADE = 0.7;

function releaseVelocity(pixelsPerSecond: number, from: Box, to: Box): number {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const distance = Math.hypot(dx, dy);

  if (distance < 8) return 0;

  return normalizeVelocity((pixelsPerSecond * dy) / distance, distance);
}

/** What the morphs obey. The driver reads the latest values at every step. */
export type MorphSettings = SampleSettings & {
  phase: Phase;
  /** The collection in navigation order, and the active photo's position in it. */
  ids: readonly string[];
  index: number;
  /** The engine asked for, before the session's fallback and reduced motion have their say. */
  engine: MorphEngine;
  reduced: boolean;
  slow: boolean;
  spring: boolean;
};

/** Why an opening starts. A reversal carries the finger's upward speed into the morph. */
export type OpenIntent =
  | { reason: "trigger" }
  | { reason: "programmatic" }
  | { reason: "reverse"; speed: number };

/**
 * What a framework layer gives the driver. It keeps the gallery's state (`galleryReducer`) and
 * renders the viewer from it; the driver finds the parts, moves them, and reports each phase back.
 */
export type MorphDriverOptions = {
  settings: Live<MorphSettings>;
  parts: Live<MorphParts>;
  /** Changes the gallery's state. The layer may render it whenever it next does. */
  send: (action: GalleryAction) => void;
  /**
   * Changes the state inside a view transition. The DOM must show it when the call returns, as
   * React's `flushSync` does, or when its promise settles, as after Vue's `nextTick`.
   */
  commit: (action: GalleryAction) => void | Promise<void>;
  /** Eases the photo back to its fitted size, when a pinch out did not close the viewer. */
  zoomHome: () => void;
};

export type MorphDriver = {
  /** Opens on an item. False when it cannot yet, such as before its trigger has mounted. */
  open: (itemId: string, intent: OpenIntent) => boolean;
  close: () => void;
  /**
   * Runs the morph of a phase the layer has just rendered. Call it before the frame paints each
   * time the phase or the state's `epoch` changes, and the returned stop before the next call.
   */
  run: (phase: Phase) => (() => void) | undefined;
  /**
   * Hands over the backdrop's or the content's element as it mounts, and null as it leaves. The
   * dialog can take more than one frame to mount, and the fade only starts once it has: this
   * puts it at the fade's first value, so the resting opacity never paints.
   */
  mount: (part: MorphSurface, node: HTMLElement | null) => void;
  /** The engine of the current morph, or of the last one. */
  engine: () => MorphEngine;
  /** A pull let go past its threshold at this many pixels per second. */
  dismiss: (velocity: number) => void;
  /** Fades the backdrop with a pinch below the fitted size, and closes past its threshold. */
  pinchOut: PinchOut;
  /** Follows the input that will close the viewer while it shows. Returns the stop. */
  watchInput: () => () => void;
  /** The current photo's trigger, or the nearest one still on the page if it is gone. */
  focusTarget: () => HTMLElement | null;
  /**
   * Returns focus to `focusTarget`, with a ring only after a keyboard close. For a layer whose
   * dialog leaves focus alone: call it once the dialog is off the page.
   */
  returnFocus: () => void;
  /**
   * Stops every morph. An opening view transition that the browser has not updated yet is dropped
   * then, unless `run` comes first, as in a Strict Mode remount. The driver can still run again.
   */
  destroy: () => void;
};

/**
 * Runs the viewer's open and close morphs: the FLIP clone, the View Transition, the fades, and
 * every hand-off between them. Making one touches nothing, so a layer can do it while it renders.
 */
export function createMorphDriver(options: MorphDriverOptions): MorphDriver {
  const { settings, parts, send, commit, zoomHome } = options;
  const surfaces: MorphSurfaces = { backdrop: null, popup: null };

  const {
    triggerAt,
    thumbAt,
    frameAt,
    mediaAt,
    sizeAt,
    heroAt,
    cachedSrc,
    shownSrc,
    thumbnailBox,
    hideThumb,
    showThumb,
    restoreVisibility,
    focusTarget,
  } = morphPartsAt(parts, settings);

  const {
    fadeBackdrop,
    fadePopup,
    setBackdrop,
    finishFades,
    holdPulledSheet,
    clearSheetHold,
    releaseSheetHold,
  } = morphFades(surfaces, settings);

  const sampler = morphSampler(settings);
  const focus = focusReturn();

  let running: MorphEngine = "flip";
  // Counts the morphs. A step that waited belongs to a morph that is over once this moved on.
  let turn = 0;
  let clone: Flight | null = null;
  let retiring: Flight | null = null;
  let keepClone = false;
  let heroMorph: HeroMorph | null = null;
  let viewTransition: ViewTransition | null = null;
  // A View Transition close stays "open" until its update callback runs.
  let vtClosing = false;
  // The thumbnail of a View Transition open whose update callback has not run yet.
  let vtQueued: HTMLElement | null = null;
  let mounted = true;
  // Only one element may carry the shared name, or the browser skips the transition.
  let shared: HTMLElement | null = null;
  let tappedBox: Box | null = null;
  let resumeFrom: { backdrop: number; popup: number } | null = null;
  let flickSpeed = 0;
  let returnsFocus = false;
  let endTrackWatch: (() => void) | null = null;
  let endFollow: (() => void) | null = null;
  let endCloseInput: (() => void) | null = null;

  function share(element: HTMLElement | null) {
    unnameSharedElement(shared);
    nameSharedElement(element);
    shared = element;
  }

  function holdPage(thumb: HTMLElement) {
    // The pseudo-elements would otherwise swallow a swipe aimed at the track. iOS Safari
    // still blocks it until the transition ends, which is accepted because VT is optional.
    document.documentElement.style.setProperty("--ombra-vt-pointer-events", "none");
    share(thumb);
  }

  function endViewTransition() {
    vtQueued = null;
    share(null);
    skipViewTransition(viewTransition);
    viewTransition = null;
  }

  function tearDown() {
    // A remount finishes an opening itself.
    turn += 1;
    running = "flip";
    vtClosing = false;
    endViewTransition();
    sampler.stop();
    stopTrackWatch();
    cancelHeroMorph();
    stopCloseInput();
  }

  function run(phase: Phase): (() => void) | undefined {
    if (!mounted && vtQueued) holdPage(vtQueued);

    mounted = true;

    if (phase === "closed") returnFocusOnce();

    if (phase !== "opening" && phase !== "closing") return;

    if (running === "vt") return;

    const token = turn;
    let alive = true;
    let attempts = 0;

    sampler.begin(phase === "opening" ? "open" : "close", running);

    if (phase === "opening") runOpen();
    else runClose();

    return () => {
      alive = false;
      stopCloseInput();
      stopTrackWatch();
      stopFollow();
      cancelHeroMorph();

      if (keepClone) {
        keepClone = false;
        clone?.hold();
      } else {
        clone?.destroy();
        clone = null;
      }

      // A replacement morph moves the turn on before this cleanup and starts
      // its own sampler. Unmount does not, so stop the rAF loop here.
      if (turn === token) sampler.stop();
    };

    function retry(again: () => void) {
      attempts += 1;

      if (attempts > 30) {
        sampler.end();

        if (phase === "opening") {
          if (surfaces.backdrop) surfaces.backdrop.style.opacity = "";

          if (surfaces.popup) surfaces.popup.style.opacity = "";

          send({ type: "opened" });
        } else {
          finishClose();
        }

        return;
      }

      requestAnimationFrame(() => {
        if (!alive || turn !== token) return;

        again();
      });
    }

    function runOpen() {
      restoreVisibility();

      const itemIndex = settings.current.index;
      const itemId = settings.current.ids[itemIndex];
      const item = mediaAt(itemIndex);
      const slide = frameAt(itemIndex);
      // Measured again now the viewer is mounted: locking the page scroll can move
      // the thumbnail, and a retried open starts frames after the tap.
      const origin = thumbnailBox(itemIndex) ?? tappedBox;

      if (itemId === undefined || !item || !slide || !origin) {
        retry(runOpen);

        return;
      }

      placeTrack(itemId);

      // Measure the slide at rest, not at the pose a reversed pull close still holds:
      // the photo would land offset by the drag and jump when the hero replaces it.
      const animateSheetBack = releaseSheetHold();
      const home = restingBox(item, slide);
      const fadeDuration = motionDuration(480, settings.current.slow, settings.current.reduced);
      const existing = clone;
      const flick = flickSpeed;
      const resume = resumeFrom;

      flickSpeed = 0;
      resumeFrom = null;

      const velocity = existing ? releaseVelocity(flick, flightVisibleBox(existing), home) : 0;

      const timing =
        running === "fade"
          ? { duration: fadeDuration, easing: MORPH_EASING }
          : morphTiming(480, velocity);

      animateSheetBack(timing.duration, timing.easing);
      fadeBackdrop(resume?.backdrop ?? 0, 1, timing.duration, timing.easing);

      if (running === "fade") {
        fadePopup(resume?.popup ?? 0, 1, timing.duration, () => {
          if (!alive || turn !== token) return;

          sampler.end();
          send({ type: "opened" });
        });

        return;
      }

      fadePopup(
        resume?.popup ?? 0,
        1,
        timing.duration,
        null,
        settings.current.spring ? timing.easing : "ease-out",
      );

      // The thumbnail's crop, at its own `object-position`, so the first frame shows its pixels.
      const crop = coverCrop(item, origin, objectPositionOf(thumbAt(itemIndex)));

      const from = poseBetween(origin, home, crop);
      const src = cachedSrc(itemIndex);
      const startPose = existing ? rebaseFlight(existing, home) : from;
      const flight = existing ?? mountFlight(home, from, src);

      clone = flight;
      hideThumb(itemIndex);

      const hero = item.element;
      const heroImage = imageIn(hero);

      hero.style.visibility = "hidden";

      // The slide may still be loading its own source. The clone's is decoded, so
      // the photo under it is ready to paint when the clone goes.
      if (heroImage && (!heroImage.complete || heroImage.naturalWidth === 0)) {
        showDecoded(heroImage, flight.image.src);
      }

      const settle = () => {
        if (!alive || turn !== token) return;

        hero.style.visibility = "";

        settleOpen(itemIndex);
      };

      // The clone holds the last frame, so waiting for the photo under it is invisible.
      const land = (completed: boolean) => {
        if (!completed) return;

        if (!heroImage) {
          settle();

          return;
        }

        void whenDecoded(heroImage, DECODE_WAIT_MS).then(settle);
      };

      void playFlight(flight, startPose, RESTING_POSE, timing.duration, timing.easing).then(land);

      // The viewer fills the visual viewport, so an address bar that collapses or
      // returns mid-flight moves the photo's resting box. Rebase onto the new box
      // and fly the rest of the way there, so the clone lands where the photo is.
      // A clone that already landed and waits on the decode moves straight there:
      // its landing has run, so it must not run again.
      followLayout(() => {
        if (clone !== flight) return;

        const next = restingBox(item, slide);

        if (boxDistance(next, flight.home) < 0.5) return;

        const remaining = flightRemaining(flight);
        const pose = rebaseFlight(flight, next);

        if (remaining <= 0) {
          void playFlight(flight, pose, RESTING_POSE, 0);

          return;
        }

        void playFlight(flight, pose, RESTING_POSE, remaining, timing.easing).then(land);
      });

      watchTrackForSwipe(() => {
        void handOffFlight(itemIndex)?.finished.then(settle, () => undefined);
      });
    }

    function runClose() {
      restoreVisibility();

      const itemId = settings.current.ids[settings.current.index];
      const flick = flickSpeed;

      flickSpeed = 0;

      const pull = Number(
        document.documentElement.style.getPropertyValue("--ombra-pull-live") || "0",
      );

      // Read before the pull is cleared. A close that cuts an opening short leaves
      // from the scrim and chrome it reached instead of jumping to full strength.
      const start: CloseStart = {
        flick,
        pull,
        scrimFrom: opacityOf(surfaces.backdrop),
        popupFrom: opacityOf(surfaces.popup),
      };

      // A trigger a virtualized list left out can come back: ask the consumer for it. A
      // fade has no box to wait for, but focus still returns to the trigger if it arrives.
      const reveal =
        itemId !== undefined && !parts.current.triggerFor(itemId)
          ? parts.current.revealItem(itemId)
          : null;

      if (itemId === undefined || !reveal || running === "fade") {
        closeFrom(itemId, start, false);

        return;
      }

      const answer = revealAnswer(reveal.result);

      if (answer === "refused") {
        closeFrom(itemId, start, true);

        return;
      }

      // The sheet and scrim keep the pose a pull released them at while the trigger comes
      // in: the pull hook clears its variable once the viewer stops taking pulls.
      holdPulledSheet(pull);

      if (surfaces.backdrop) surfaces.backdrop.style.opacity = String(start.scrimFrom);

      waitForTrigger(itemId, answer, reveal.result, start);
    }

    /** Waits, frame by frame, for a revealed trigger to mount and hold still, then closes. */
    function waitForTrigger(
      itemId: string,
      answer: "answered" | "pending",
      result: RevealResult,
      start: CloseStart,
    ) {
      const began = performance.now();
      let wait = startRevealWait(answer);
      let rejected = false;

      if (result instanceof Promise) {
        result.then(
          () => {
            wait = { ...wait, answered: true };
          },
          () => {
            rejected = true;
          },
        );
      }

      const frame = () => {
        if (!alive || turn !== token) return;

        const source = parts.current.triggerFor(itemId);
        const box = source?.media && isRendered(source.element) ? screenBox(source.media) : null;
        const step = revealStep(wait, { elapsed: performance.now() - began, box });

        wait = step.wait;

        if (!rejected && step.verdict === "wait") {
          requestAnimationFrame(frame);

          return;
        }

        closeFrom(itemId, start, rejected || step.verdict === "fade");
      };

      requestAnimationFrame(frame);
    }

    /**
     * The close itself: a morph onto the trigger when it has a box to land on, else a fade.
     * Found by ID, since the collection may have changed while the close waited.
     */
    function closeFrom(itemId: string | undefined, start: CloseStart, fade: boolean) {
      const { flick, pull, scrimFrom, popupFrom } = start;
      const itemIndex = itemId === undefined ? -1 : settings.current.ids.indexOf(itemId);
      const item = mediaAt(itemIndex);
      const trigger = triggerAt(itemIndex);
      const thumb = thumbAt(itemIndex);

      // A trigger that unmounted, or one a scroll container still clips after
      // revealing it, has no box to land on. Fade instead of flying somewhere wrong.
      const revealed =
        !fade && item && thumb && isRendered(trigger) ? revealElement(trigger) : "hidden";

      if (running === "fade" || revealed === "hidden" || !item || !thumb) {
        const fadeDuration = motionDuration(200, settings.current.slow, settings.current.reduced);

        sampler.faded();
        const flying = clone;

        clone = null;

        // A photo still in the air fades where it is, so it never jumps to rest.
        if (flying) {
          const hero = heroAt(itemIndex);

          if (hero) hero.style.visibility = "hidden";

          retiring?.destroy();
          retiring = flying;
          retireFlight(flying, fadeDuration);
        }

        // Same as the morph: keep the sheet and scrim where a pull released them.
        document.documentElement.style.setProperty("--ombra-pull-live", "0");
        holdPulledSheet(pull);
        fadeBackdrop(scrimFrom, 0, fadeDuration);
        fadePopup(popupFrom, 0, fadeDuration, () => {
          if (!alive || turn !== token) return;

          sampler.end();
          finishClose();
        });

        return;
      }

      // Revealing it may have brought a thumbnail the page had not decoded yet. A thumbnail
      // element that wraps its image, such as a video's poster and badge, waits on that image.
      const thumbImage = imageIn(thumb) ?? thumb;

      if (thumbImage instanceof HTMLImageElement) void thumbImage.decode().catch(() => undefined);

      const slide = frameAt(itemIndex);

      // Where the pull or a pinch below fit left the photo.
      const pulledBox = slide ? shownBox(item, slide) : null;

      document.documentElement.style.setProperty("--ombra-pull-live", "0");
      // A wait for the trigger held the pulled pose on the sheet. Measure the rest without it.
      clearSheetHold();

      const home = slide ? restingBox(item, slide) : clone?.home;

      if (!home) {
        finishClose();

        return;
      }

      // The pull hook clears the variable when the gesture ends, which would snap
      // the sheet and scrim back before paint. Hold the dragged pose on the sheet
      // and fade the scrim from the opacity the drag already reached.
      holdPulledSheet(pull);

      const thumbBox = screenBox(thumb);

      const crop = coverCrop(item, thumbBox, objectPositionOf(thumb));

      const endPose = poseBetween(thumbBox, home, crop);
      const fromBox = pulledBox ?? home;
      const velocity = releaseVelocity(flick, fromBox, thumbBox);
      const timing = morphTiming(420, velocity);
      const hero = item.element;

      hero.style.visibility = "hidden";

      hideThumb(itemIndex);
      fadeBackdrop(scrimFrom, 0, timing.duration, timing.easing);
      fadePopup(
        popupFrom,
        0,
        timing.duration,
        null,
        settings.current.spring ? timing.easing : "ease-out",
      );

      let from: FlipPose = RESTING_POSE;
      let flight = clone;

      if (flight) {
        from = flight.hold();
      } else if (pulledBox && boxDistance(pulledBox, home) > 0.5) {
        from = poseBetween(pulledBox, home, NO_CROP);
      }

      if (!flight) {
        flight = mountFlight(home, from, shownSrc(itemIndex));
        clone = flight;

        // A video's frame does not match its poster, so the flight leaves with the frame on
        // screen and dissolves it into the poster the thumbnail shows.
        const video = hero.querySelector("video");

        if (video && opacityOf(video) > 0) flight.coverWithFrame(video, timing.duration * 0.6);
      }

      let target = thumbBox;

      // The clone holds the thumbnail's pose until the thumbnail can paint.
      const land = (completed: boolean) => {
        if (!alive || turn !== token || !completed) return;

        void whenDecoded(thumbImage, DECODE_WAIT_MS).then(() => {
          if (!alive || turn !== token) return;

          showThumb(itemIndex);
          clone?.destroy();
          clone = null;
          sampler.end();
          finishClose();
        });
      };

      void playFlight(flight, from, endPose, timing.duration, timing.easing).then(land);

      // A page that scrolls or a viewport that resizes mid-close moves the thumbnail.
      // Fly the rest of the way to where it is now instead of its old coordinates.
      // A clone that already landed and waits on the decode moves straight there:
      // its landing has run, so it must not run again.
      followLayout(() => {
        if (clone !== flight) return;

        const next = screenBox(thumb, thumbBox.angle);

        if (boxDistance(next, target) < 0.5) return;

        target = next;

        const remaining = flightRemaining(flight);

        // A breakpoint that resizes the thumbnail may move its crop too.
        const nextCrop = coverCrop(item, next, objectPositionOf(thumb));

        const pose = poseBetween(next, home, nextCrop);

        if (remaining <= 0) {
          void playFlight(flight, flight.hold(), pose, 0);

          return;
        }

        void playFlight(flight, flight.hold(), pose, remaining, timing.easing).then(land);
      });

      armCloseInput(
        () =>
          boxDistance(flightVisibleBox(flight), target) < ARRIVED_PX &&
          opacityOf(surfaces.backdrop) < FADED_OPACITY &&
          opacityOf(surfaces.popup) < FADED_OPACITY,
        () => {
          finishFades();
          flight.finish();
        },
      );
    }
  }

  /** The engine the next morph asks for: the request, or the session's fallback, read now. */
  function sessionEngine(): MorphEngine {
    return sessionMorphEngine(
      settings.current.engine,
      morphFallbackSnapshot(),
      settings.current.fallback,
    );
  }

  /** A view transition the browser skipped: the rest of the session runs FLIP. */
  function viewTransitionSkipped() {
    if (settings.current.fallback === "auto")
      reportMorphFallback({ type: "view-transition-skipped" });
  }

  function stopFollow() {
    endFollow?.();
    endFollow = null;
  }

  function followLayout(changed: () => void) {
    stopFollow();
    endFollow = watchLayoutShift(surfaces.popup, changed);
  }

  function settleOpen(itemIndex: number) {
    stopTrackWatch();
    stopFollow();
    heroMorph = null;
    showThumb(itemIndex);
    clone?.destroy();
    clone = null;
    sampler.end();
    send({ type: "opened" });
  }

  function stopTrackWatch() {
    endTrackWatch?.();
    endTrackWatch = null;
  }

  function watchTrackForSwipe(onSwipe: () => void) {
    stopTrackWatch();

    const track = parts.current.slides()?.element;

    if (!track) return;

    const start = track.scrollLeft;

    const onScroll = () => {
      if (Math.abs(track.scrollLeft - start) < SWIPE_START_PX) return;

      stopTrackWatch();
      onSwipe();
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    endTrackWatch = () => {
      track.removeEventListener("scroll", onScroll);
    };
  }

  /** Everything the opening fade should still reach once the photo itself is opaque. */
  function viewerPartsAround(hero: HTMLElement): HTMLElement[] {
    const around = surfaces.popup?.querySelectorAll<HTMLElement>(
      "header, footer, [data-slot=ombra-nav], [data-slot=ombra-slide]",
    );

    // A caption beside the photo, inside its own slide, fades with the rest.
    const slide = hero.closest("[data-slot=ombra-slide]");
    const besides = slide ? [...slide.children].filter((part) => part instanceof HTMLElement) : [];

    return [...(around ?? []), ...besides].filter(
      (part): part is HTMLElement => part instanceof HTMLElement && !part.contains(hero),
    );
  }

  function revealHero(hero: HTMLElement, src: string) {
    const image = imageIn(hero);

    // A swipe can arrive before the slide's own source has loaded. The thumbnail
    // the morph started from is already decoded, and the sharp source replaces it.
    if (image && (!image.complete || image.naturalWidth === 0)) showDecoded(image, src);

    hero.style.visibility = "";
  }

  // The hero lives in the scroller, so it follows a native swipe with no lag. It
  // takes over the clone's animation at the same moment, which keeps it on the same
  // pixels. The popup fade would turn it translucent, so that moves to the rest.
  function handOffFlight(itemIndex: number): Animation | null {
    const flight = clone;
    const hero = heroAt(itemIndex);

    if (!flight || !hero) return null;

    const morph = continueFlight(flight, hero);

    if (!morph) return null;

    const animations = [morph];

    for (const fade of surfaces.popup?.getAnimations() ?? []) {
      for (const part of viewerPartsAround(hero)) {
        const moved = continueAnimation(fade, part);

        if (moved) animations.push(moved);
      }

      fade.cancel();
    }

    revealHero(hero, flight.image.src);
    stopFollow();
    flight.destroy();
    clone = null;
    heroMorph = { index: itemIndex, hero, animations };

    return morph;
  }

  // A view transition cannot move onto an element, so this restarts from its live
  // frame and scrim. The curve changes, but the photo stays on the same pixels.
  function handOffViewTransition(itemIndex: number, token: number) {
    const item = mediaAt(itemIndex);
    const hero = item?.element;
    const box = readViewTransitionBox();
    const remaining = viewTransitionRemaining();

    if (!item || !hero || !box || remaining <= 0) return;

    const scrim = Number(
      getComputedStyle(document.documentElement, "::view-transition-new(root)").opacity,
    );

    const crop = coverCrop(item, box);
    const heroBox = boxFromRect(hero.getBoundingClientRect());
    const pose = poseBetween(box, heroBox, crop);
    // A new animation can start a fraction of a millisecond in the future, and
    // without a backwards fill the photo would paint at rest for that one frame.
    const timing = { duration: remaining, easing: MORPH_EASING, fill: "backwards" as const };

    const morph = hero.animate(flightKeyframes(pose, RESTING_POSE, heroBox), timing);

    const around = viewerPartsAround(hero).map((part) =>
      part.animate([{ opacity: scrim }, { opacity: 1 }], timing),
    );

    heroMorph = { index: itemIndex, hero, animations: [morph, ...around] };
    hideThumb(itemIndex);
    revealHero(hero, cachedSrc(itemIndex));
    endViewTransition();
    fadeBackdrop(scrim, 1, remaining);

    void morph.finished.then(
      () => {
        if (turn === token) settleOpen(itemIndex);
      },
      () => undefined,
    );
  }

  function cancelHeroMorph() {
    for (const animation of heroMorph?.animations ?? []) animation.cancel();

    heroMorph = null;
  }

  // A close during the handoff starts from wherever the photo is, so it goes back
  // to being a clone. If the swipe already selected another slide, that one is at rest.
  function reclaimHeroMorph() {
    const handoff = heroMorph;

    if (!handoff) return;

    const pose = readPose(handoff.hero);

    cancelHeroMorph();

    if (handoff.index !== settings.current.index) return;

    clone = mountFlight(
      boxFromRect(handoff.hero.getBoundingClientRect()),
      pose,
      cachedSrc(handoff.index),
    );
  }

  // A view transition cannot run backwards. A close during its opening swaps the
  // pseudo-elements for a clone on the same pixels, with the viewer at the scrim's
  // current strength, so the close leaves from where the photo is instead of the end.
  function reclaimViewTransitionOpening() {
    if (settings.current.phase !== "opening" || running !== "vt" || !viewTransition) return;

    const itemIndex = settings.current.index;
    const item = mediaAt(itemIndex);
    const slide = frameAt(itemIndex);
    const box = readViewTransitionBox();

    if (!item || !slide || !box || clone || settings.current.reduced) return;

    const scrim = Number(
      getComputedStyle(document.documentElement, "::view-transition-new(root)").opacity,
    );

    // The clone's home is the photo at rest, where the FLIP close expects it.
    const home = restingBox(item, slide);
    const crop = coverCrop(item, box);
    const pose = poseBetween(box, home, crop);

    clone = mountFlight(home, pose, cachedSrc(itemIndex));
    hideThumb(itemIndex);
    // The opening's own clean-up only runs when it settles, which it no longer will.
    endViewTransition();

    const opacity = String(Number.isFinite(scrim) ? scrim : 1);

    if (surfaces.backdrop) surfaces.backdrop.style.opacity = opacity;

    if (surfaces.popup) surfaces.popup.style.opacity = opacity;
  }

  function placeTrack(itemId: string) {
    parts.current.slides()?.scrollTo(itemId, "auto");
  }

  function morphTiming(baseMs: number, velocity: number) {
    if (settings.current.reduced || !settings.current.spring) {
      return {
        duration: motionDuration(baseMs, settings.current.slow, settings.current.reduced),
        easing: MORPH_EASING,
      };
    }

    const curve = springCurve({ ...MORPH_SPRING, velocity });

    return {
      duration: settings.current.slow ? curve.duration * 3 : curve.duration,
      easing: curve.easing,
    };
  }

  function finishClose() {
    stopFollow();
    clearSheetHold();
    document.documentElement.style.setProperty("--ombra-pull-live", "0");

    restoreVisibility();
    returnsFocus = true;
    send({ type: "closed" });
  }

  function stopCloseInput() {
    endCloseInput?.();
    endCloseInput = null;
  }

  function armCloseInput(arrived: () => boolean, finish: () => void) {
    stopCloseInput();

    const stopInput = listenForCloseInput({
      onReverse: (speed) => reopenItem(settings.current.index, speed),
      onTap: (x, y) => {
        const itemIndex = closeTapTarget(x, y);

        return itemIndex !== null && reopenItem(itemIndex, 0);
      },
    });

    const stopWatching = watchSettled(arrived, finish);

    endCloseInput = () => {
      stopInput();
      stopWatching();
    };
  }

  /** A reversal is an open request too, so a controlled parent can refuse it. */
  function reopenItem(itemIndex: number, speed: number): boolean {
    const itemId = settings.current.ids[itemIndex];

    return itemId !== undefined && parts.current.requestOpen(itemId, { reason: "reverse", speed });
  }

  function closeTapTarget(x: number, y: number): number | null {
    const flight = clone;

    const live = vtClosing ? readViewTransitionBox() : flight && flightVisibleBox(flight);

    // The flying photo covers whatever is under it, so it wins the hit test.
    if (live && boxContains(live, x, y)) return settings.current.index;

    const itemIndex = settings.current.ids.findIndex((_, candidate) => {
      const trigger = triggerAt(candidate);

      return trigger && boxContains(boxFromRect(trigger.getBoundingClientRect()), x, y);
    });

    return itemIndex < 0 ? null : itemIndex;
  }

  function reopenFromClose(nextIndex: number, speed: number): boolean {
    const closingIndex = settings.current.index;
    const same = nextIndex === closingIndex;
    let resume = { backdrop: opacityOf(surfaces.backdrop), popup: opacityOf(surfaces.popup) };

    if (vtClosing) {
      const item = sizeAt(closingIndex);
      const box = readViewTransitionBox();

      if (!item || !box) return false;

      // A view transition cannot run backwards, and the dialog is already gone
      // from the DOM behind it. Replace the pseudo-elements with a FLIP clone at
      // the same frame, which every later step already knows how to reverse.
      const crop = coverCrop(item, box);
      const home = uncropBox(box, crop);
      // On its own box, the pose only crops, and turns the photo as far as the group was.
      const pose = poseBetween(box, home, crop);

      const oldRoot = getComputedStyle(document.documentElement, "::view-transition-old(root)");
      const scrim = Number.parseFloat(oldRoot.opacity);

      resume = { backdrop: scrim || 0, popup: scrim || 0 };
      clone = mountFlight(home, pose, cachedSrc(closingIndex));
      vtClosing = false;
      endViewTransition();

      if (same) hideThumb(closingIndex);
    }

    stopCloseInput();

    if (!same && clone) {
      retiring?.destroy();
      retiring = clone;
      clone = null;
      retireFlight(retiring, motionDuration(120, settings.current.slow, settings.current.reduced));
    }

    flickSpeed = same ? -speed : 0;
    resumeFrom = resume;
    document.documentElement.style.setProperty("--ombra-pull-live", "0");

    return openAt(nextIndex, true);
  }

  function openAt(nextIndex: number, handoff = false): boolean {
    const trigger = triggerAt(nextIndex);
    const thumb = thumbAt(nextIndex);
    const itemId = settings.current.ids[nextIndex];

    if (!trigger || itemId === undefined) return false;

    endViewTransition();
    // A thumbnail mostly cut off by a scroll container would fly out with its hidden
    // part showing on the first frame, so it fades in instead. So does a trigger with no
    // media to fly from, such as a text button.
    running = resolveMorphEngine(
      sessionEngine(),
      settings.current.reduced || !thumb || !mostlyUnclipped(trigger),
    );
    tappedBox = screenBox(thumb ?? trigger);

    if (thumb && !handoff && running === "vt" && !clone) {
      openWithViewTransition(nextIndex, itemId, thumb);

      return true;
    }

    // A clone already in the air keeps flying, and the FLIP effect bails while
    // the driver is still "vt", which would leave the dialog stuck in "opening".
    if (running === "vt") running = "flip";

    keepClone = clone !== null;
    turn += 1;
    send({ type: "open-requested", itemId, restart: true });

    return true;
  }

  function openWithViewTransition(nextIndex: number, itemId: string, thumb: HTMLElement) {
    const token = ++turn;
    const timing = morphTiming(480, 0);

    sampler.begin("open", running);
    document.documentElement.style.setProperty("--ombra-vt-duration", `${timing.duration}ms`);
    document.documentElement.style.setProperty("--ombra-vt-easing", timing.easing);
    holdPage(thumb);

    vtQueued = thumb;

    // The browser runs these later, even for a transition that was skipped. By then a close or
    // another open can have moved the turn on, or the viewer can have unmounted.
    const showViewer = () => {
      if (turn !== token) return;

      if (!mounted) {
        tearDown();

        return;
      }

      vtQueued = null;
      share(null);

      return commit({ type: "open-requested", itemId, restart: false });
    };

    const flyToHero = () => {
      if (turn !== token) return;

      share(heroAt(nextIndex));
      placeTrack(itemId);
      watchTrackForSwipe(() => {
        handOffViewTransition(nextIndex, token);
      });
    };

    const transition = runViewTransition(
      () => afterUpdate(showViewer, flyToHero),
      viewTransitionSkipped,
    );

    viewTransition = transition;

    const settled = () => {
      if (turn !== token) return;

      document.documentElement.style.removeProperty("--ombra-vt-pointer-events");

      // A swipe skipped the transition, and the hero's morph ends the opening.
      if (heroMorph) return;

      stopTrackWatch();
      share(null);
      viewTransition = null;
      sampler.end();
      send({ type: "opened" });
    };

    void transition?.finished.then(settled, settled);
  }

  function startClose() {
    const { phase } = settings.current;

    // A View Transition close still reads as "open" until its commit lands.
    if (vtClosing || phase === "closed" || phase === "closing") return;

    stopTrackWatch();
    document.documentElement.style.removeProperty("--ombra-vt-pointer-events");
    reclaimHeroMorph();
    reclaimViewTransitionOpening();
    running = resolveMorphEngine(sessionEngine(), settings.current.reduced);
    endViewTransition();

    const trigger = triggerAt(settings.current.index);
    const thumb = thumbAt(settings.current.index);
    // Like the open, a trigger with no media to land on is no morph target.
    const canMorph = trigger && thumb ? mostlyVisible(trigger) : false;

    if (running === "vt" && canMorph && thumb && !clone) {
      closeWithViewTransition(thumb);

      return;
    }

    // Same bail-out as open: an off-screen thumbnail, or a flight already in
    // the air, must fall through to FLIP/fade instead of staying on "vt".
    if (running === "vt") running = "flip";

    keepClone = clone !== null;
    turn += 1;
    send({ type: "close-requested" });
  }

  function closeWithViewTransition(thumb: HTMLElement) {
    const token = ++turn;
    const hero = heroAt(settings.current.index);
    const flick = flickSpeed;

    flickSpeed = 0;

    const from = hero ? boxFromRect(hero.getBoundingClientRect()) : null;

    vtClosing = true;

    const landing = screenBox(thumb);
    const velocity = from ? releaseVelocity(flick, from, landing) : 0;

    const timing = morphTiming(420, velocity);

    sampler.begin("close", running);
    document.documentElement.style.setProperty("--ombra-vt-duration", `${timing.duration}ms`);
    document.documentElement.style.setProperty("--ombra-vt-easing", timing.easing);

    share(hero);

    const hideViewer = () => {
      if (turn !== token) return;

      share(null);

      // The framework layer unmounts the dialog in this same commit.
      return commit({ type: "closed" });
    };

    const flyToThumb = () => {
      if (turn !== token) return;

      revealElement(thumb.parentElement instanceof HTMLElement ? thumb.parentElement : thumb);
      share(thumb);
    };

    const transition = runViewTransition(
      () => afterUpdate(hideViewer, flyToThumb),
      viewTransitionSkipped,
    );

    viewTransition = transition;
    armCloseInput(
      () => {
        const box = readViewTransitionBox();

        return (
          box !== null &&
          boxDistance(box, screenBox(thumb, landing.angle)) < ARRIVED_PX &&
          viewTransitionFaded(FADED_OPACITY)
        );
      },
      () => {
        skipViewTransition(transition);
      },
    );

    const settled = () => {
      if (turn !== token) return;

      stopCloseInput();
      share(null);
      vtClosing = false;
      viewTransition = null;
      sampler.end();
      document.documentElement.style.setProperty("--ombra-pull-live", "0");
    };

    void transition?.finished.then(settled, settled);
  }

  function returnFocus() {
    const trigger = focusTarget();

    if (trigger) focus.returnFocus(trigger);
  }

  function returnFocusOnce() {
    if (!returnsFocus) return;

    returnsFocus = false;
    const trigger = focusTarget();

    requestAnimationFrame(() => {
      // The close already revealed its own trigger. A stand-in for one that is
      // gone must not scroll the page once the viewer has faded.
      if (trigger) focus.returnFocus(trigger);
    });
  }

  /** Runs once the layer has had two frames to answer a close that a controlled parent may refuse. */
  function whenRefused(refused: () => void) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!vtClosing) refused();
      });
    });
  }

  return {
    open(itemId, intent) {
      const nextIndex = settings.current.ids.indexOf(itemId);

      if (nextIndex < 0) return false;

      if (intent.reason === "reverse" || settings.current.phase === "closing" || vtClosing) {
        return reopenFromClose(nextIndex, intent.reason === "reverse" ? intent.speed : 0);
      }

      return openAt(nextIndex);
    },
    close: startClose,
    run,
    mount(part, node) {
      surfaces[part] = node;

      if (!node || settings.current.phase !== "opening" || running === "vt") return;

      node.style.opacity = String(resumeFrom?.[part] ?? 0);
    },
    engine: () => running,
    dismiss(velocity) {
      flickSpeed = velocity;
      parts.current.requestClose();

      // The pull already let go, so put the sheet back rather than leave it shrunk at the
      // drag's pose.
      whenRefused(() => {
        const { phase } = settings.current;

        if (phase !== "open" && phase !== "opening") return;

        flickSpeed = 0;
        document.documentElement.style.setProperty("--ombra-pull-live", "0");
      });
    },
    pinchOut: {
      move(progress) {
        // Reduced motion keeps the scrim still, as the pull does. Back at fit, the pull's CSS
        // owns the scrim again.
        if (!settings.current.reduced) {
          setBackdrop(progress > 0 ? String(1 - progress * SCRIM_FADE) : "");
        }
      },
      close() {
        parts.current.requestClose();

        // Put the photo and the scrim back rather than leave them where the fingers let go.
        whenRefused(() => {
          if (settings.current.phase !== "open") return;

          zoomHome();
          fadeBackdrop(
            opacityOf(surfaces.backdrop),
            1,
            motionDuration(320, settings.current.slow, settings.current.reduced),
          );
        });
      },
      back(duration) {
        fadeBackdrop(opacityOf(surfaces.backdrop), 1, duration);
      },
    },
    watchInput: focus.watchInput,
    focusTarget,
    returnFocus,
    destroy() {
      mounted = false;
      // Another gallery can open in the same commit, so the page is free at once.
      share(null);
      document.documentElement.style.removeProperty("--ombra-vt-pointer-events");

      // React's Strict Mode unmounts and remounts in one go, and the open that the first mount
      // asked for has to survive it. Its update callback tears down if nothing remounted.
      if (!vtQueued) tearDown();
    },
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
