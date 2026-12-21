"use client";

import { cn } from "cn";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";

import { attachChromeTap, chromeReducer } from "@ombra/core/chrome-tap";
import { listenForCloseInput } from "@ombra/core/close-input";
import { startFrameSampler } from "@ombra/core/frame-sampler";
import type { FrameSampler } from "@ombra/core/frame-sampler";
import { isOpen } from "@ombra/core/gallery-state";
import {
  boxContains,
  boxDistance,
  boxFromRect,
  containBox,
  coverCrop,
  NO_CROP,
  objectPositionOf,
  isRendered,
  mostlyUnclipped,
  mostlyVisible,
  poseBetween,
  RESTING_POSE,
  restsOnSlide,
  revealElement,
  screenBox,
  imageIn,
  uncropBox,
} from "@ombra/core/geometry";
import { viewerKey, viewerKeyAxis } from "@ombra/core/gesture-arbitration";
import { STAND_IN_ATTRIBUTE } from "@ombra/core/media-status";
import {
  MORPH_EASING,
  afterUpdate,
  continueAnimation,
  continueFlight,
  flightKeyframes,
  flightRemaining,
  flightVisibleBox,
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
} from "@ombra/core/morph";
import type { Flight } from "@ombra/core/morph";
import {
  morphFallbackSnapshot,
  reportMorphFallback,
  serverMorphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@ombra/core/morph-fallback";
import { revealAnswer, revealStep, startRevealWait } from "@ombra/core/reveal-wait";
import type { RevealResult } from "@ombra/core/reveal-wait";
import { MORPH_SPRING, normalizeVelocity, springCurve } from "@ombra/core/spring";
import { motionDuration } from "@ombra/core/types";
import type { Box, FlipPose, FrameSample, MorphEngine, MorphKind } from "@ombra/core/types";
import type { PinchOut, ZoomLimit } from "@ombra/core/zoom";

import { navigateTo, stepFrom, viewerShortcut } from "./ombra-controls";
import { useOmbraRoot } from "./ombra-root";
import type { OmbraMediaSource } from "./ombra-root";
import { fitToVisualViewport, usePageZoomGuard } from "./use-page-zoom-guard";
import { usePull } from "./use-pull";
import { useReducedMotion } from "./use-reduced-motion";
import { useReducerWithBailout } from "./use-reducer-with-bailout";
import { useZoom } from "./use-zoom";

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

// How far one arrow key moves the view over a zoomed photo, in screen pixels.
const KEY_PAN_PX = 80;

export type OmbraDiagnosticsProps = {
  children?: ReactNode;
  /** Triples every morph duration, to inspect a transition frame by frame. */
  slow?: boolean | undefined;
  /** Spike experiment: a spring curve in place of the cubic easing (MAR-12 kept the cubic). */
  spring?: boolean | undefined;
  /** Called after each open or close with its frame timing. The spike's readout and benchmark collect these. */
  onFrameSample?: ((kind: MorphKind, sample: FrameSample) => void) | undefined;
};

type Diagnostics = Omit<OmbraDiagnosticsProps, "children">;

const DiagnosticsContext = createContext<Diagnostics>({});

/**
 * Inspection settings for every viewer inside it: slow motion, the spring experiment and
 * frame timing. Development aid; a composition never needs it.
 */
export function OmbraDiagnostics({ children, slow, spring, onFrameSample }: OmbraDiagnosticsProps) {
  const value = useMemo(() => ({ slow, spring, onFrameSample }), [slow, spring, onFrameSample]);

  return <DiagnosticsContext.Provider value={value}>{children}</DiagnosticsContext.Provider>;
}

function releaseVelocity(pixelsPerSecond: number, from: Box, to: Box): number {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const distance = Math.hypot(dx, dy);

  if (distance < 8) return 0;

  return normalizeVelocity((pixelsPerSecond * dy) / distance, distance);
}

function opacityOf(element: HTMLElement | null): number {
  return element ? Number.parseFloat(getComputedStyle(element).opacity) : 0;
}

/**
 * How much of the backdrop a full pull or a full shrink fades, as the `ombra` item's CSS
 * does for the pull.
 */
const SCRIM_FADE = 0.7;

/**
 * Where a photo shows when a close starts. A pinch that shrank it below its fitted size left
 * it there, so the close leaves from the media's box on screen. Otherwise, where it rests.
 */
function shownBox(media: OmbraMediaSource, frame: HTMLElement): Box {
  const zoom = media.element.closest<HTMLElement>("[data-slot=ombra-zoom]");
  const transform = zoom && frame.contains(zoom) ? getComputedStyle(zoom).transform : "none";

  if (transform !== "none" && new DOMMatrixReadOnly(transform).a < 0.999) {
    return boxFromRect(media.element.getBoundingClientRect());
  }

  return restingBox(media, frame);
}

/**
 * Where a photo rests: its media's own box, so a media the caller sized, placed or
 * transformed is still where the morph lands. A zoomed surface scales the media away from
 * rest, so then this falls back to the largest box of its ratio centred in its frame. Every
 * measurement runs after the viewer has cancelled its own hand-off animations.
 */
function restingBox(media: OmbraMediaSource, frame: HTMLElement): Box {
  const zoom = media.element.closest<HTMLElement>("[data-slot=ombra-zoom]");

  if (zoom && frame.contains(zoom) && getComputedStyle(zoom).transform !== "none") {
    return containBox(boxFromRect(frame.getBoundingClientRect()), media.width / media.height);
  }

  return boxFromRect(media.element.getBoundingClientRect());
}

/**
 * Paints `src`, a decoded thumbnail, on an image still loading its own source. An image with
 * a `srcset` (Next.js Image always has one) would keep choosing from it, so the set comes
 * off until the browser's own choice has decoded, then goes back, with the image's own `src`.
 */
function showDecoded(image: HTMLImageElement, src: string) {
  const srcset = image.getAttribute("srcset");
  const sizes = image.getAttribute("sizes");
  const own = image.getAttribute("src");
  const loader = new Image();

  if (srcset !== null) {
    if (sizes !== null) loader.sizes = sizes;

    loader.srcset = srcset;
    image.removeAttribute("srcset");
  }

  if (own !== null) loader.src = own;

  image.setAttribute(STAND_IN_ATTRIBUTE, src);
  image.src = src;

  void loader
    .decode()
    .catch(() => undefined)
    .then(() => {
      image.removeAttribute(STAND_IN_ATTRIBUTE);

      // Something else, such as a render, has set a source since.
      if (image.getAttribute("src") !== src || image.hasAttribute("srcset")) return;

      if (srcset !== null) image.setAttribute("srcset", srcset);

      if (own !== null) image.setAttribute("src", own);
    });
}

/**
 * The viewer's morph driver: it runs the open and close morphs, the pull to dismiss and zoom,
 * and finds the photos through the parts. `OmbraSlides` supplies the track, each `OmbraSlide`
 * its snap box and each `OmbraMedia` the box a morph lands on. `OmbraPortal` runs it, and
 * `OmbraBackdrop` and `OmbraContent` take its props, so a composition never calls it.
 */
export function useOmbraViewer() {
  const { slow = false, spring = false, onFrameSample } = useContext(DiagnosticsContext);
  const reduced = useReducedMotion();
  const root = useOmbraRoot();
  const fallbackMode = root.morphFallback;

  const fallback = useSyncExternalStore(
    subscribeMorphFallback,
    morphFallbackSnapshot,
    serverMorphFallbackSnapshot,
  );

  // The requested morph, or the cheaper one this session fell back to.
  const engine = sessionMorphEngine(root.morph, fallback, fallbackMode);
  const { state: gallery, send } = root;
  const { phase, activeId, epoch: animEpoch, itemIds: ids } = gallery;

  // Positions still address the parts' DOM lists; the active ID chooses which one.
  const index = Math.max(0, activeId === null ? 0 : ids.indexOf(activeId));

  const open = isOpen(gallery);
  const [chrome, sendChrome] = useReducerWithBailout(chromeReducer, "shown");
  const chromeRef = useRef(chrome);

  chromeRef.current = chrome;

  // The pull hook listens on the track, so the viewer renders again when it mounts.
  const trackNode = useSyncExternalStore(
    root.subscribeSlides,
    () => root.slides()?.element ?? null,
    () => null,
  );

  const trackRef = useRef<HTMLElement | null>(null);

  trackRef.current = trackNode;

  const popupRef = useRef<HTMLDivElement>(null);
  const stopChromeRef = useRef<(() => void) | null>(null);
  const toggleChromeRef = useRef<() => void>(() => {});
  const backdropRef = useRef<HTMLDivElement>(null);
  const backdropAnimationRef = useRef<Animation | null>(null);
  const popupAnimationRef = useRef<Animation | null>(null);
  const sheetAnimationRef = useRef<Animation | null>(null);
  const flightRef = useRef<Flight | null>(null);
  const retiringFlightRef = useRef<Flight | null>(null);
  const closeInputRef = useRef<(() => void) | null>(null);
  const vtClosingRef = useRef(false);
  const resumeRef = useRef<{ backdrop: number; popup: number } | null>(null);
  const preserveFlightRef = useRef(false);
  const heroMorphRef = useRef<HeroMorph | null>(null);
  const stopTrackWatchRef = useRef<(() => void) | null>(null);
  const stopFollowRef = useRef<(() => void) | null>(null);
  const tokenRef = useRef(0);
  const originRef = useRef<Box | null>(null);
  const phaseRef = useRef(phase);
  const indexRef = useRef(index);
  const engineRef = useRef(root.morph);
  const fallbackModeRef = useRef(fallbackMode);
  const slowRef = useRef(slow);
  const springRef = useRef(spring);
  const flickRef = useRef(0);
  const reducedRef = useRef(reduced);
  const driverRef = useRef<MorphEngine>("flip");
  const zoomGestureRef = useRef(false);
  // True while a pull holds the photo. The zoom reads it to leave a pinch alone.
  const pullGestureRef = useRef(false);
  const sizesRef = useRef(new Map<string, { width: number; height: number }>());
  const samplerRef = useRef<FrameSampler | null>(null);
  const sampleKindRef = useRef<MorphKind>("open");
  // The engine that animates the sampled morph, and when it started, for the fallback.
  const sampleEngineRef = useRef<MorphEngine>("flip");
  const sampleStartRef = useRef(0);
  // Whether the page was hidden at any point of the sample: a hidden page stops drawing.
  const sampleHiddenRef = useRef(false);
  const stopHiddenWatchRef = useRef<(() => void) | null>(null);
  const vtRef = useRef<ViewTransition | null>(null);
  const seenId = useRef(activeId);
  const rootRef = useRef(root);
  const idsRef = useRef(ids);

  phaseRef.current = phase;
  indexRef.current = index;
  toggleChromeRef.current = () => {
    if (phaseRef.current !== "open") return;

    const popup = popupRef.current;
    const hiding = chromeRef.current === "shown";

    sendChrome({ type: "chrome-toggled" });

    // Focus inside a chrome region shows that region, and focus on the page means
    // the next key never reaches the viewer. The dialog is outside the tab order,
    // so it can hold focus while the controls disappear. A tap that focused the
    // track leaves that focus alone: the track is inside the dialog and already
    // receives the shortcuts.
    if (!hiding || !popup) return;

    const active = document.activeElement;
    const inside = active instanceof Node && popup.contains(active);

    const inChrome =
      active instanceof Element && active.closest("[data-slot=ombra-chrome]") !== null;

    if (!inside || inChrome) popup.focus({ preventScroll: true });
  };

  rootRef.current = root;
  idsRef.current = ids;
  engineRef.current = root.morph;
  fallbackModeRef.current = fallbackMode;
  slowRef.current = slow;
  springRef.current = spring;
  reducedRef.current = reduced;

  const effective: MorphEngine = reduced ? "fade" : engine;
  const onFrameSampleRef = useRef(onFrameSample);

  onFrameSampleRef.current = onFrameSample;
  const count = ids.length;

  // The track reports whether it has come to rest; the pull waits for that.
  const settledRef = useMemo<RefObject<boolean>>(
    () => ({
      get current() {
        return rootRef.current.slides()?.settled() ?? true;
      },
      set current(_: boolean) {},
    }),
    [],
  );

  // The active slide's `OmbraZoom`. A slide without one does not zoom.
  const layerRef = useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        const itemId = idsRef.current[indexRef.current];

        return itemId === undefined ? null : rootRef.current.zoomFor(itemId);
      },
      set current(_: HTMLElement | null) {},
    }),
    [],
  );

  // What limits the active photo's zoom: its media, natural width and the consumer's hint.
  const limitRef = useMemo<RefObject<ZoomLimit | null>>(
    () => ({
      get current() {
        const itemId = idsRef.current[indexRef.current];

        if (itemId === undefined) return null;

        const media = rootRef.current.mediaFor(itemId);

        if (!media) return null;

        return {
          media: media.element,
          width: media.width,
          hint: rootRef.current.zoomHintFor(itemId),
        };
      },
      set current(_: ZoomLimit | null) {},
    }),
    [],
  );

  // Whether the track rests on the active slide, so a pinch can start on it. A finger
  // that catches a fling holds the track between slides with no scroll events, and
  // the active item lags one render behind the slide the track settled on.
  const restedRef = useMemo<RefObject<boolean>>(
    () => ({
      get current() {
        const slides = rootRef.current.slides();

        if (!slides) return true;

        return (
          slides.settled() &&
          restsOnSlide(slides.element) &&
          slides.centred() === idsRef.current[indexRef.current]
        );
      },
      set current(_: boolean) {},
    }),
    [],
  );

  const settleTrack = () => {
    rootRef.current.slides()?.settle();
  };

  // A pinch below the photo's fitted size fades the backdrop as a pull does, and closes the
  // viewer when the fingers lift past the threshold.
  const pinchOut: PinchOut = {
    move: (progress) => {
      const backdrop = backdropRef.current;

      // Reduced motion keeps the scrim still, as the pull does.
      if (!backdrop || reducedRef.current) return;

      backdropAnimationRef.current?.cancel();
      backdropAnimationRef.current = null;
      // Back at fit, the pull's CSS owns the scrim again.
      backdrop.style.opacity = progress > 0 ? String(1 - progress * SCRIM_FADE) : "";
    },
    close: () => {
      rootRef.current.requestClose();

      // A controlled parent may refuse the close. Put the photo and the scrim back rather
      // than leave them where the fingers let go.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (vtClosingRef.current || phaseRef.current !== "open") return;

          zoomRef.current.home();
          fadeBackdrop(
            opacityOf(backdropRef.current),
            1,
            motionDuration(320, slowRef.current, reducedRef.current),
          );
        });
      });
    },
    back: (duration) => {
      fadeBackdrop(opacityOf(backdropRef.current), 1, duration);
    },
  };

  const zoom = useZoom(
    trackRef,
    layerRef,
    phase === "open",
    settleTrack,
    spring,
    slow,
    reduced,
    zoomGestureRef,
    pullGestureRef,
    restedRef,
    limitRef,
    pinchOut,
  );

  // Before the morph layout effects, so FLIP measures the viewer where it is shown.
  usePageZoomGuard(open, popupRef);

  // A FLIP or fade opening can be cut by a vertical drag. A view transition opening
  // hands its presses to the root, which already dismisses as an outside press.
  const pullCutsOpening = phase === "opening" && driverRef.current !== "vt";

  const pulling = usePull(
    trackNode,
    (phase === "open" || pullCutsOpening) && !zoom.zoomed,
    pullCutsOpening,
    settledRef,
    reduced,
    slow,
    spring,
    (velocity) => {
      flickRef.current = velocity;
      rootRef.current.requestClose();

      // A controlled parent may refuse the close. The pull hook already let go, so
      // put the sheet back rather than leave it shrunk at the drag's pose.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          // A View Transition close stays "open" until its update callback runs.
          if (vtClosingRef.current) return;

          if (phaseRef.current !== "open" && phaseRef.current !== "opening") return;

          flickRef.current = 0;
          document.documentElement.style.setProperty("--ombra-pull-live", "0");
        });
      });
    },
    pullGestureRef,
  );

  const zoomRef = useRef(zoom);

  zoomRef.current = zoom;

  // The zoom actions drive the viewer's zoom through the root, and hear when it crosses
  // its fitted size.
  const { zoomed } = zoom;

  useLayoutEffect(() => {
    const controls = root.zoomControlsRef;

    controls.current = {
      zoomIn: () => zoomRef.current.zoomIn(),
      zoomOut: () => zoomRef.current.zoomOut(),
      reset: () => zoomRef.current.reset(),
      home: () => zoomRef.current.home(),
      zoomed: () => zoomed,
    };
    root.notifyZoom();

    return () => {
      controls.current = null;
      root.notifyZoom();
    };
  }, [zoomed, root.zoomControlsRef, root.notifyZoom]);

  // A zoom gesture owns the track's scroll position, and a zoomed photo stays where it is.
  useLayoutEffect(() => {
    const hold = root.trackHoldRef;

    hold.current = () => {
      if (zoomGestureRef.current) return "gesture";

      return zoomRef.current.zoomed ? "zoomed" : "free";
    };

    return () => {
      hold.current = null;
    };
  }, [root.trackHoldRef]);

  useLayoutEffect(() => {
    if (seenId.current === activeId) return;

    seenId.current = activeId;
    zoomRef.current.reset();
  }, [activeId]);

  // The active slide's zoom surface. When it leaves or is replaced, a zoom on it would hold
  // the track and the pull with nothing left to zoom out.
  const zoomSurface = useSyncExternalStore(
    root.subscribeZoom,
    () => (activeId === null ? null : root.zoomFor(activeId)),
    () => null,
  );

  const seenSurface = useRef(zoomSurface);

  useLayoutEffect(() => {
    const previous = seenSurface.current;

    seenSurface.current = zoomSurface;

    if (previous !== null && previous !== zoomSurface) zoomRef.current.reset();
  }, [zoomSurface]);

  useLayoutEffect(() => {
    root.driverRef.current = {
      open: (itemId, intent) => {
        const nextIndex = idsRef.current.indexOf(itemId);

        if (nextIndex < 0) return false;

        if (intent.reason === "reverse" || phaseRef.current === "closing" || vtClosingRef.current) {
          return reopenFromClose(nextIndex, intent.reason === "reverse" ? intent.speed : 0);
        }

        return openAt(nextIndex);
      },
      close: startClose,
    };
  });

  useLayoutEffect(() => {
    const driver = root.driverRef;

    return () => {
      driver.current = null;
    };
  }, [root.driverRef]);

  // The dialog can take more than one frame to mount, and the fade only starts once
  // it has. Mount at the fade's first value so the resting opacity never paints.
  const openingOpacity = (part: "backdrop" | "popup"): string | null => {
    if (phaseRef.current !== "opening" || driverRef.current === "vt") return null;

    return String(resumeRef.current?.[part] ?? 0);
  };

  const bindBackdrop = useCallback((node: HTMLDivElement | null) => {
    backdropRef.current = node;

    const opacity = openingOpacity("backdrop");

    if (node && opacity !== null) node.style.opacity = opacity;
  }, []);

  const bindPopup = useCallback((node: HTMLDivElement | null) => {
    stopChromeRef.current?.();
    stopChromeRef.current = null;
    popupRef.current = node;

    if (node) {
      fitToVisualViewport(node);
      stopChromeRef.current = attachChromeTap(
        node,
        () => toggleChromeRef.current(),
        () => phaseRef.current === "open",
      );
    }

    const opacity = openingOpacity("popup");

    if (node && opacity !== null) node.style.opacity = opacity;
  }, []);

  useLayoutEffect(() => {
    if (phase === "opening" || phase === "closed") sendChrome({ type: "chrome-reset" });
  }, [phase, sendChrome]);

  useLayoutEffect(() => {
    if (phase !== "opening" && phase !== "closing") return;

    if (driverRef.current === "vt") return;

    const token = tokenRef.current;
    let alive = true;
    let attempts = 0;

    beginSample(phase === "opening" ? "open" : "close");

    if (phase === "opening") runOpen();
    else runClose();

    return () => {
      alive = false;
      stopCloseInput();
      stopTrackWatch();
      stopFollow();
      cancelHeroMorph();

      if (preserveFlightRef.current) {
        preserveFlightRef.current = false;
        flightRef.current?.hold();
      } else {
        flightRef.current?.destroy();
        flightRef.current = null;
      }

      // A replacement morph increments the token before this cleanup and starts
      // its own sampler. Unmount does not, so stop the rAF loop here.
      if (tokenRef.current === token) {
        samplerRef.current?.stop();
        samplerRef.current = null;
        stopHiddenWatchRef.current?.();
        stopHiddenWatchRef.current = null;
      }
    };

    function retry(again: () => void) {
      attempts += 1;

      if (attempts > 30) {
        endSample();

        if (phase === "opening") {
          if (backdropRef.current) backdropRef.current.style.opacity = "";

          if (popupRef.current) popupRef.current.style.opacity = "";

          send({ type: "opened" });
        } else {
          finishClose();
        }

        return;
      }

      requestAnimationFrame(() => {
        if (!alive || tokenRef.current !== token) return;

        again();
      });
    }

    function runOpen() {
      restoreVisibility();

      const itemIndex = indexRef.current;
      const item = mediaAt(itemIndex);
      const slide = frameAt(itemIndex);
      // Measured again now the viewer is mounted: locking the page scroll can move
      // the thumbnail, and a retried open starts frames after the tap.
      const origin = thumbnailBox(itemIndex) ?? originRef.current;

      if (!item || !slide || !origin) {
        retry(runOpen);

        return;
      }

      placeTrack(item.itemId);

      // Measure the slide at rest, not at the pose a reversed pull close still holds:
      // the photo would land offset by the drag and jump when the hero replaces it.
      const animateSheetBack = releaseSheetHold();
      const home = restingBox(item, slide);
      const fadeDuration = motionDuration(480, slowRef.current, reducedRef.current);
      const existing = flightRef.current;
      const flick = flickRef.current;
      const resume = resumeRef.current;

      flickRef.current = 0;
      resumeRef.current = null;

      const velocity = existing ? releaseVelocity(flick, flightVisibleBox(existing), home) : 0;

      const timing =
        driverRef.current === "fade"
          ? { duration: fadeDuration, easing: MORPH_EASING }
          : morphTiming(480, velocity);

      animateSheetBack(timing.duration, timing.easing);
      fadeBackdrop(resume?.backdrop ?? 0, 1, timing.duration, timing.easing);

      if (driverRef.current === "fade") {
        fadePopup(resume?.popup ?? 0, 1, timing.duration, () => {
          if (!alive || tokenRef.current !== token) return;

          endSample();
          send({ type: "opened" });
        });

        return;
      }

      fadePopup(
        resume?.popup ?? 0,
        1,
        timing.duration,
        null,
        springRef.current ? timing.easing : "ease-out",
      );

      // The thumbnail's crop, at its own `object-position`, so the first frame shows its pixels.
      const crop = coverCrop(item, origin, objectPositionOf(thumbAt(itemIndex)));

      const from = poseBetween(origin, home, crop);
      const src = cachedSrc(itemIndex);
      const startPose = existing ? rebaseFlight(existing, home) : from;
      const flight = existing ?? mountFlight(home, from, src);

      flightRef.current = flight;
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
        if (!alive || tokenRef.current !== token) return;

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
        if (flightRef.current !== flight) return;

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

      const itemId = idsRef.current[indexRef.current];
      const flick = flickRef.current;

      flickRef.current = 0;

      const pull = Number(
        document.documentElement.style.getPropertyValue("--ombra-pull-live") || "0",
      );

      // Read before the pull is cleared. A close that cuts an opening short leaves
      // from the scrim and chrome it reached instead of jumping to full strength.
      const start: CloseStart = {
        flick,
        pull,
        scrimFrom: opacityOf(backdropRef.current),
        popupFrom: opacityOf(popupRef.current),
      };

      // A trigger a virtualized list left out can come back: ask the consumer for it. A
      // fade has no box to wait for, but focus still returns to the trigger if it arrives.
      const reveal =
        itemId !== undefined && !rootRef.current.triggerFor(itemId)
          ? rootRef.current.revealItem(itemId)
          : null;

      if (itemId === undefined || !reveal || driverRef.current === "fade") {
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

      if (backdropRef.current) backdropRef.current.style.opacity = String(start.scrimFrom);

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
        if (!alive || tokenRef.current !== token) return;

        const source = rootRef.current.triggerFor(itemId);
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
      const itemIndex = itemId === undefined ? -1 : idsRef.current.indexOf(itemId);
      const item = mediaAt(itemIndex);
      const trigger = triggerAt(itemIndex);
      const thumb = thumbAt(itemIndex);

      // A trigger that unmounted, or one a scroll container still clips after
      // revealing it, has no box to land on. Fade instead of flying somewhere wrong.
      const revealed =
        !fade && item && thumb && isRendered(trigger) ? revealElement(trigger) : "hidden";

      if (driverRef.current === "fade" || revealed === "hidden" || !item || !thumb) {
        const fadeDuration = motionDuration(200, slowRef.current, reducedRef.current);

        sampleEngineRef.current = "fade";
        const flying = flightRef.current;

        flightRef.current = null;

        // A photo still in the air fades where it is, so it never jumps to rest.
        if (flying) {
          const hero = heroAt(itemIndex);

          if (hero) hero.style.visibility = "hidden";

          retiringFlightRef.current?.destroy();
          retiringFlightRef.current = flying;
          retireFlight(flying, fadeDuration);
        }

        // Same as the morph: keep the sheet and scrim where a pull released them.
        document.documentElement.style.setProperty("--ombra-pull-live", "0");
        holdPulledSheet(pull);
        fadeBackdrop(scrimFrom, 0, fadeDuration);
        fadePopup(popupFrom, 0, fadeDuration, () => {
          if (!alive || tokenRef.current !== token) return;

          endSample();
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

      const home = slide ? restingBox(item, slide) : flightRef.current?.home;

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
        springRef.current ? timing.easing : "ease-out",
      );

      let from: FlipPose = RESTING_POSE;
      let flight = flightRef.current;

      if (flight) {
        from = flight.hold();
      } else if (pulledBox && boxDistance(pulledBox, home) > 0.5) {
        from = poseBetween(pulledBox, home, NO_CROP);
      }

      if (!flight) {
        flight = mountFlight(home, from, shownSrc(itemIndex));
        flightRef.current = flight;

        // A video's frame does not match its poster, so the flight leaves with the frame on
        // screen and dissolves it into the poster the thumbnail shows.
        const video = hero.querySelector("video");

        if (video && opacityOf(video) > 0) flight.coverWithFrame(video, timing.duration * 0.6);
      }

      let target = thumbBox;

      // The clone holds the thumbnail's pose until the thumbnail can paint.
      const land = (completed: boolean) => {
        if (!alive || tokenRef.current !== token || !completed) return;

        void whenDecoded(thumbImage, DECODE_WAIT_MS).then(() => {
          if (!alive || tokenRef.current !== token) return;

          showThumb(itemIndex);
          flightRef.current?.destroy();
          flightRef.current = null;
          endSample();
          finishClose();
        });
      };

      void playFlight(flight, from, endPose, timing.duration, timing.easing).then(land);

      // A page that scrolls or a viewport that resizes mid-close moves the thumbnail.
      // Fly the rest of the way to where it is now instead of its old coordinates.
      // A clone that already landed and waits on the decode moves straight there:
      // its landing has run, so it must not run again.
      followLayout(() => {
        if (flightRef.current !== flight) return;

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
          opacityOf(backdropRef.current) < FADED_OPACITY &&
          opacityOf(popupRef.current) < FADED_OPACITY,
        () => {
          backdropAnimationRef.current?.finish();
          popupAnimationRef.current?.finish();
          flight.finish();
        },
      );
    }
    // The animation reads refs on purpose so a re-render does not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animEpoch]);

  function beginSample(kind: MorphKind) {
    // A close that cuts an open short still reports the open's frames so far.
    endSample();
    sampleKindRef.current = kind;
    sampleEngineRef.current = driverRef.current;
    sampleStartRef.current = performance.now();
    sampleHiddenRef.current = document.hidden;

    // Kept with its own remover: a later render's endSample has new function identities.
    const markHidden = () => {
      sampleHiddenRef.current = true;
    };

    document.addEventListener("visibilitychange", markHidden);
    stopHiddenWatchRef.current = () => {
      document.removeEventListener("visibilitychange", markHidden);
    };

    samplerRef.current = startFrameSampler();
  }

  function endSample() {
    const sample = samplerRef.current?.stop() ?? null;

    samplerRef.current = null;
    stopHiddenWatchRef.current?.();
    stopHiddenWatchRef.current = null;

    if (sample && sample.frames > 1) {
      onFrameSampleRef.current?.(sampleKindRef.current, sample);

      // A tab in the background draws nothing, which says nothing about the device.
      if (fallbackModeRef.current === "auto" && !sampleHiddenRef.current && !document.hidden) {
        reportMorphFallback({
          type: "morph-ended",
          engine: sampleEngineRef.current,
          sample,
          elapsedMs: performance.now() - sampleStartRef.current,
        });
      }
    }
  }

  /** The engine the next morph asks for: the request, or the session's fallback, read now. */
  function sessionEngine(): MorphEngine {
    return sessionMorphEngine(engineRef.current, morphFallbackSnapshot(), fallbackModeRef.current);
  }

  /** A view transition the browser skipped: the rest of the session runs FLIP. */
  function viewTransitionSkipped() {
    if (fallbackModeRef.current === "auto")
      reportMorphFallback({ type: "view-transition-skipped" });
  }

  /** The trigger on the page for a photo, which is also its focus target. */
  function triggerAt(itemIndex: number): HTMLElement | null {
    const itemId = idsRef.current[itemIndex];

    return itemId === undefined ? null : (rootRef.current.triggerFor(itemId)?.element ?? null);
  }

  /** The thumbnail a photo's morph flies from and lands on. */
  function thumbAt(itemIndex: number): HTMLElement | null {
    const itemId = idsRef.current[itemIndex];

    return itemId === undefined ? null : (rootRef.current.triggerFor(itemId)?.media ?? null);
  }

  /**
   * The box a photo's media fits and centres itself in: its parent, or the zoom surface's
   * parent, since zooming scales the surface and never the resting box. In the gallery that
   * is the slide; a slide with a caption gives the media a box of its own.
   */
  function frameAt(itemIndex: number): HTMLElement | null {
    const itemId = idsRef.current[itemIndex];

    if (itemId === undefined || !rootRef.current.slideFor(itemId)) return null;

    const media = rootRef.current.mediaFor(itemId)?.element ?? null;
    const zoom = rootRef.current.zoomFor(itemId);

    return (zoom && media && zoom.contains(media) ? zoom : media)?.parentElement ?? null;
  }

  /** The media a photo's morph lands on, with its intrinsic size. Only while the viewer is mounted. */
  function mediaAt(itemIndex: number): OmbraMediaSource | null {
    const itemId = idsRef.current[itemIndex];
    const media = itemId === undefined ? null : rootRef.current.mediaFor(itemId);

    if (itemId !== undefined && media) {
      sizesRef.current.set(itemId, { width: media.width, height: media.height });
    }

    return media;
  }

  /**
   * A photo's intrinsic size. It outlives the media, because a view transition close leaves
   * nothing mounted behind it while the photo is still in flight.
   */
  function sizeAt(itemIndex: number): { width: number; height: number } | null {
    const itemId = idsRef.current[itemIndex];

    return (
      mediaAt(itemIndex) ?? (itemId === undefined ? null : sizesRef.current.get(itemId)) ?? null
    );
  }

  function heroAt(itemIndex: number): HTMLElement | null {
    return mediaAt(itemIndex)?.element ?? null;
  }

  function cachedSrc(itemIndex: number): string {
    const thumb = thumbAt(itemIndex);
    const src = thumb instanceof HTMLImageElement ? thumb.currentSrc : "";

    return src || imageIn(heroAt(itemIndex))?.currentSrc || "";
  }

  /** The source the viewer shows for a photo, which is decoded, or the thumbnail's. */
  function shownSrc(itemIndex: number): string {
    const image = imageIn(heroAt(itemIndex));

    if (image?.complete && image.naturalWidth > 0 && image.currentSrc) return image.currentSrc;

    return cachedSrc(itemIndex);
  }

  function showHeroes() {
    for (const itemId of idsRef.current) {
      const hero = rootRef.current.mediaFor(itemId)?.element;

      if (hero) hero.style.visibility = "";
    }
  }

  function thumbnailBox(itemIndex: number): Box | null {
    const trigger = triggerAt(itemIndex);
    const thumb = thumbAt(itemIndex);

    if (!thumb || !isRendered(trigger)) return null;

    return screenBox(thumb);
  }

  /** The current slide's trigger, or the nearest one still on the page if it is gone. */
  function focusTarget(): HTMLElement | null {
    const count = idsRef.current.length;
    const current = indexRef.current;

    for (let distance = 0; distance < count; distance += 1) {
      for (const candidate of [current - distance, current + distance]) {
        const trigger = candidate >= 0 && candidate < count ? triggerAt(candidate) : null;

        if (isRendered(trigger)) return trigger;
      }
    }

    return null;
  }

  function stopFollow() {
    stopFollowRef.current?.();
    stopFollowRef.current = null;
  }

  function followLayout(changed: () => void) {
    stopFollow();
    stopFollowRef.current = watchLayoutShift(popupRef.current, changed);
  }

  function hideThumb(itemIndex: number) {
    const thumb = thumbAt(itemIndex);

    if (thumb) thumb.style.visibility = "hidden";
  }

  function showThumb(itemIndex: number) {
    const thumb = thumbAt(itemIndex);

    if (thumb) thumb.style.visibility = "";
  }

  function restoreVisibility() {
    for (const itemIndex of idsRef.current.keys()) {
      const thumb = thumbAt(itemIndex);

      if (thumb) thumb.style.visibility = "";
    }

    showHeroes();
  }

  function sheetElement(): HTMLElement | null {
    const sheet = popupRef.current?.querySelector("[data-slot=ombra-sheet]");

    if (sheet instanceof HTMLElement) return sheet;

    return null;
  }

  function holdPulledSheet(pull: number) {
    sheetAnimationRef.current?.cancel();
    sheetAnimationRef.current = null;

    // Reduced motion fades the close. The sheet stays where it rests, with no pull scale.
    if (reducedRef.current) {
      clearSheetHold();

      return;
    }

    // The pull is signed: negative while the photo is pushed up.
    const amount = Math.abs(pull);

    if (amount <= 0.02) return;

    const sheet = sheetElement();

    if (!sheet) return;

    sheet.style.transform = `translate3d(0, ${pull * 22}dvh, 0) scale(${1 - amount * 0.07})`;
    sheet.style.transformOrigin = "center center";
    sheet.style.borderRadius = `${amount * 24}px`;
  }

  function clearSheetHold() {
    const sheet = sheetElement();

    if (!sheet) return;

    sheet.style.transform = "";
    sheet.style.transformOrigin = "";
    sheet.style.borderRadius = "";
  }

  /**
   * A reversed pull dismissal starts with the sheet still held at the drag pose.
   * Clears the hold so the caller can measure the resting layout, and returns the
   * animation back from that pose for the caller to start once it has.
   */
  function releaseSheetHold(): (duration: number, easing: string) => void {
    const sheet = sheetElement();
    const transform = sheet?.style.transform;
    const borderRadius = sheet?.style.borderRadius;

    clearSheetHold();

    return (duration, easing) => {
      animateSheetFrom(sheet, transform, borderRadius, duration, easing);
    };
  }

  function animateSheetFrom(
    sheet: HTMLElement | null,
    transform: string | undefined,
    borderRadius: string | undefined,
    duration: number,
    easing: string,
  ) {
    if (!sheet || !transform || duration <= 0) return;

    sheetAnimationRef.current?.cancel();
    sheetAnimationRef.current = sheet.animate(
      [
        { transform, borderRadius },
        { transform: "none", borderRadius: "0px" },
      ],
      { duration, easing },
    );
  }

  function settleOpen(itemIndex: number) {
    stopTrackWatch();
    stopFollow();
    heroMorphRef.current = null;
    showThumb(itemIndex);
    flightRef.current?.destroy();
    flightRef.current = null;
    endSample();
    send({ type: "opened" });
  }

  function stopTrackWatch() {
    stopTrackWatchRef.current?.();
    stopTrackWatchRef.current = null;
  }

  function watchTrackForSwipe(onSwipe: () => void) {
    stopTrackWatch();

    const track = trackRef.current;

    if (!track) return;

    const start = track.scrollLeft;

    const onScroll = () => {
      if (Math.abs(track.scrollLeft - start) < SWIPE_START_PX) return;

      stopTrackWatch();
      onSwipe();
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    stopTrackWatchRef.current = () => {
      track.removeEventListener("scroll", onScroll);
    };
  }

  /** Everything the opening fade should still reach once the photo itself is opaque. */
  function viewerPartsAround(hero: HTMLElement): HTMLElement[] {
    const parts = popupRef.current?.querySelectorAll<HTMLElement>(
      "header, footer, [data-slot=ombra-nav], [data-slot=ombra-slide]",
    );

    // A caption beside the photo, inside its own slide, fades with the rest.
    const slide = hero.closest("[data-slot=ombra-slide]");
    const besides = slide ? [...slide.children].filter((part) => part instanceof HTMLElement) : [];

    return [...(parts ?? []), ...besides].filter(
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
    const flight = flightRef.current;
    const hero = heroAt(itemIndex);

    if (!flight || !hero) return null;

    const morph = continueFlight(flight, hero);

    if (!morph) return null;

    const animations = [morph];

    for (const fade of popupRef.current?.getAnimations() ?? []) {
      for (const part of viewerPartsAround(hero)) {
        const moved = continueAnimation(fade, part);

        if (moved) animations.push(moved);
      }

      fade.cancel();
    }

    revealHero(hero, flight.image.src);
    stopFollow();
    flight.destroy();
    flightRef.current = null;
    heroMorphRef.current = { index: itemIndex, hero, animations };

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

    const fades = viewerPartsAround(hero).map((part) =>
      part.animate([{ opacity: scrim }, { opacity: 1 }], timing),
    );

    heroMorphRef.current = { index: itemIndex, hero, animations: [morph, ...fades] };
    hideThumb(itemIndex);
    unnameSharedElement(hero);
    revealHero(hero, cachedSrc(itemIndex));
    skipViewTransition(vtRef.current);
    vtRef.current = null;
    fadeBackdrop(scrim, 1, remaining);

    void morph.finished.then(
      () => {
        if (tokenRef.current === token) settleOpen(itemIndex);
      },
      () => undefined,
    );
  }

  function cancelHeroMorph() {
    for (const animation of heroMorphRef.current?.animations ?? []) animation.cancel();

    heroMorphRef.current = null;
  }

  // A close during the handoff starts from wherever the photo is, so it goes back
  // to being a clone. If the swipe already selected another slide, that one is at rest.
  function reclaimHeroMorph() {
    const handoff = heroMorphRef.current;

    if (!handoff) return;

    const pose = readPose(handoff.hero);

    cancelHeroMorph();

    if (handoff.index !== indexRef.current) return;

    flightRef.current = mountFlight(
      boxFromRect(handoff.hero.getBoundingClientRect()),
      pose,
      cachedSrc(handoff.index),
    );
  }

  // A view transition cannot run backwards. A close during its opening swaps the
  // pseudo-elements for a clone on the same pixels, with the viewer at the scrim's
  // current strength, so the close leaves from where the photo is instead of the end.
  function reclaimViewTransitionOpening() {
    if (phaseRef.current !== "opening" || driverRef.current !== "vt" || !vtRef.current) return;

    const itemIndex = indexRef.current;
    const item = mediaAt(itemIndex);
    const slide = frameAt(itemIndex);
    const box = readViewTransitionBox();

    if (!item || !slide || !box || flightRef.current || reducedRef.current) return;

    const scrim = Number(
      getComputedStyle(document.documentElement, "::view-transition-new(root)").opacity,
    );

    // The clone's home is the photo at rest, where the FLIP close expects it.
    const home = restingBox(item, slide);
    const crop = coverCrop(item, box);
    const pose = poseBetween(box, home, crop);

    flightRef.current = mountFlight(home, pose, cachedSrc(itemIndex));
    hideThumb(itemIndex);
    // The opening's own clean-up only runs when it settles, which it no longer will.
    unnameSharedElement(item.element);
    skipViewTransition(vtRef.current);
    vtRef.current = null;

    const opacity = String(Number.isFinite(scrim) ? scrim : 1);

    if (backdropRef.current) backdropRef.current.style.opacity = opacity;

    if (popupRef.current) popupRef.current.style.opacity = opacity;
  }

  useLayoutEffect(
    () => () => {
      stopTrackWatch();
      cancelHeroMorph();
    },
    // Only refs are read, and this only runs on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function placeTrack(itemId: string) {
    rootRef.current.slides()?.scrollTo(itemId, "auto");
  }

  function morphTiming(baseMs: number, velocity: number) {
    if (reducedRef.current || !springRef.current) {
      return {
        duration: motionDuration(baseMs, slowRef.current, reducedRef.current),
        easing: MORPH_EASING,
      };
    }

    const curve = springCurve({ ...MORPH_SPRING, velocity });

    return {
      duration: slowRef.current ? curve.duration * 3 : curve.duration,
      easing: curve.easing,
    };
  }

  function fadeBackdrop(from: number, to: number, duration: number, easing: string = MORPH_EASING) {
    const backdrop = backdropRef.current;

    if (!backdrop) return;

    backdropAnimationRef.current?.cancel();
    backdropAnimationRef.current = null;
    // The resting CSS opacity is 1. Cancelling a fade-out drops fill:forwards and
    // the scrim paints at full strength for a frame before the dialog unmounts.
    backdrop.style.opacity = to === 0 && duration <= 0 ? "0" : "";

    if (duration <= 0) return;

    const animation = backdrop.animate([{ opacity: from }, { opacity: to }], {
      duration,
      easing,
      fill: "forwards",
    });

    backdropAnimationRef.current = animation;

    void animation.finished.then(
      () => {
        if (backdropAnimationRef.current !== animation) return;

        backdrop.style.opacity = to === 0 ? "0" : "";
        animation.cancel();
        backdropAnimationRef.current = null;
      },
      () => undefined,
    );
  }

  function fadePopup(
    from: number,
    to: number,
    duration: number,
    done: (() => void) | null,
    easing = "ease-out",
  ) {
    const popup = popupRef.current;

    popupAnimationRef.current?.cancel();
    popupAnimationRef.current = null;

    if (!popup || duration <= 0) {
      if (popup) popup.style.opacity = done ? "" : String(to);

      done?.();

      return;
    }

    popup.style.opacity = "";

    const animation = popup.animate([{ opacity: from }, { opacity: to }], {
      duration,
      easing,
      fill: "forwards",
    });

    popupAnimationRef.current = animation;

    void animation.finished.then(
      () => {
        if (!done) return;

        popup.style.opacity = "";
        done();
      },
      () => undefined,
    );
  }

  const restoreFocusRef = useRef(false);
  const lastInputRef = useRef<"keyboard" | "pointer" | null>(null);
  const viewing = phase !== "closed";

  // The browser decides whether focus moved by script shows a ring from the last input, and
  // a wheel does not count as one: a trackpad swipe that closes the viewer would leave a
  // keyboard ring on the thumbnail. So the viewer tells it which input closed it.
  useEffect(() => {
    if (!viewing) return;

    lastInputRef.current = null;

    const keyboard = () => {
      lastInputRef.current = "keyboard";
    };

    const pointer = () => {
      lastInputRef.current = "pointer";
    };

    const capture = { capture: true, passive: true };

    window.addEventListener("keydown", keyboard, capture);
    window.addEventListener("pointerdown", pointer, capture);
    window.addEventListener("wheel", pointer, capture);

    return () => {
      window.removeEventListener("keydown", keyboard, capture);
      window.removeEventListener("pointerdown", pointer, capture);
      window.removeEventListener("wheel", pointer, capture);
    };
  }, [viewing]);

  function returnFocus(target: HTMLElement) {
    // TypeScript before 6 has no `focusVisible`; browsers without it ignore the option.
    const options: FocusOptions & { focusVisible?: boolean } = { preventScroll: true };

    if (lastInputRef.current !== null) options.focusVisible = lastInputRef.current === "keyboard";

    // The dialog may have returned focus already, and focusing the active element again
    // changes nothing, so a ring it drew has to be dropped first.
    if (options.focusVisible === false && target.matches(":focus-visible")) target.blur();

    target.focus(options);
  }

  function finishClose() {
    stopFollow();
    clearSheetHold();
    document.documentElement.style.setProperty("--ombra-pull-live", "0");

    restoreVisibility();
    restoreFocusRef.current = true;
    send({ type: "closed" });
  }

  useLayoutEffect(() => {
    if (phase !== "closed") return;

    if (!restoreFocusRef.current) return;

    restoreFocusRef.current = false;
    const trigger = focusTarget();

    requestAnimationFrame(() => {
      // The close already revealed its own trigger. A stand-in for one that is
      // gone must not scroll the page once the viewer has faded.
      if (trigger) returnFocus(trigger);
    });
  }, [phase]);

  function stopCloseInput() {
    closeInputRef.current?.();
    closeInputRef.current = null;
  }

  useEffect(() => stopCloseInput, []);

  function armCloseInput(arrived: () => boolean, finish: () => void) {
    stopCloseInput();

    const stopInput = listenForCloseInput({
      onReverse: (speed) => reopenItem(indexRef.current, speed),
      onTap: (x, y) => {
        const itemIndex = closeTapTarget(x, y);

        return itemIndex !== null && reopenItem(itemIndex, 0);
      },
    });

    const stopWatching = watchSettled(arrived, finish);

    closeInputRef.current = () => {
      stopInput();
      stopWatching();
    };
  }

  /** A reversal is an open request too, so a controlled parent can refuse it. */
  function reopenItem(itemIndex: number, speed: number): boolean {
    const itemId = idsRef.current[itemIndex];

    return (
      itemId !== undefined && rootRef.current.requestOpen(itemId, { reason: "reverse", speed })
    );
  }

  function closeTapTarget(x: number, y: number): number | null {
    const flight = flightRef.current;

    const live = vtClosingRef.current
      ? readViewTransitionBox()
      : flight && flightVisibleBox(flight);

    // The flying photo covers whatever is under it, so it wins the hit test.
    if (live && boxContains(live, x, y)) return indexRef.current;

    const itemIndex = idsRef.current.findIndex((_, candidate) => {
      const trigger = triggerAt(candidate);

      return trigger && boxContains(boxFromRect(trigger.getBoundingClientRect()), x, y);
    });

    return itemIndex < 0 ? null : itemIndex;
  }

  function reopenFromClose(nextIndex: number, speed: number): boolean {
    const closingIndex = indexRef.current;
    const same = nextIndex === closingIndex;
    let resume = { backdrop: opacityOf(backdropRef.current), popup: opacityOf(popupRef.current) };

    if (vtClosingRef.current) {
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
      flightRef.current = mountFlight(home, pose, cachedSrc(closingIndex));
      vtClosingRef.current = false;
      skipViewTransition(vtRef.current);
      vtRef.current = null;

      if (same) hideThumb(closingIndex);
    }

    stopCloseInput();

    if (!same && flightRef.current) {
      retiringFlightRef.current?.destroy();
      retiringFlightRef.current = flightRef.current;
      flightRef.current = null;
      retireFlight(
        retiringFlightRef.current,
        motionDuration(120, slowRef.current, reducedRef.current),
      );
    }

    flickRef.current = same ? -speed : 0;
    resumeRef.current = resume;
    document.documentElement.style.setProperty("--ombra-pull-live", "0");

    return openAt(nextIndex, true);
  }

  function openAt(nextIndex: number, handoff = false): boolean {
    const trigger = triggerAt(nextIndex);
    const thumb = thumbAt(nextIndex);
    const itemId = idsRef.current[nextIndex];

    if (!trigger || itemId === undefined) return false;

    skipViewTransition(vtRef.current);
    // A thumbnail mostly cut off by a scroll container would fly out with its hidden
    // part showing on the first frame, so it fades in instead. So does a trigger with no
    // media to fly from, such as a text button.
    driverRef.current = resolveMorphEngine(
      sessionEngine(),
      reducedRef.current || !thumb || !mostlyUnclipped(trigger),
    );
    originRef.current = screenBox(thumb ?? trigger);

    if (thumb && !handoff && driverRef.current === "vt" && !flightRef.current) {
      openWithViewTransition(nextIndex, itemId, thumb);

      return true;
    }

    // A clone already in the air keeps flying, and the FLIP effect bails while
    // the driver is still "vt", which would leave the dialog stuck in "opening".
    if (driverRef.current === "vt") driverRef.current = "flip";

    preserveFlightRef.current = flightRef.current !== null;
    tokenRef.current += 1;
    send({ type: "open-requested", itemId, restart: true });

    return true;
  }

  function openWithViewTransition(nextIndex: number, itemId: string, thumb: HTMLElement) {
    const token = ++tokenRef.current;
    const timing = morphTiming(480, 0);

    beginSample("open");
    document.documentElement.style.setProperty("--ombra-vt-duration", `${timing.duration}ms`);
    document.documentElement.style.setProperty("--ombra-vt-easing", timing.easing);
    // The pseudo-elements would otherwise swallow a swipe aimed at the track. iOS Safari
    // still blocks it until the transition ends, which is accepted because VT is optional.
    document.documentElement.style.setProperty("--ombra-vt-pointer-events", "none");
    nameSharedElement(thumb);

    const showViewer = () => {
      unnameSharedElement(thumb);
      flushSync(() => {
        send({ type: "open-requested", itemId, restart: false });
      });
    };

    const flyToHero = () => {
      nameSharedElement(heroAt(nextIndex));
      placeTrack(itemId);
      watchTrackForSwipe(() => {
        handOffViewTransition(nextIndex, token);
      });
    };

    const transition = runViewTransition(
      () => afterUpdate(showViewer, flyToHero),
      viewTransitionSkipped,
    );

    vtRef.current = transition;

    const settled = () => {
      if (tokenRef.current !== token) return false;

      document.documentElement.style.removeProperty("--ombra-vt-pointer-events");

      // A swipe skipped the transition, and the hero's morph ends the opening.
      return heroMorphRef.current === null;
    };

    void transition?.finished.then(
      () => {
        if (!settled()) return;

        stopTrackWatch();
        unnameSharedElement(thumb);

        unnameSharedElement(heroAt(nextIndex));

        endSample();
        send({ type: "opened" });
        vtRef.current = null;
      },
      () => {
        if (!settled()) return;

        stopTrackWatch();
        endSample();
        send({ type: "opened" });
      },
    );
  }

  function startClose() {
    if (phaseRef.current === "closed" || phaseRef.current === "closing") return;

    stopTrackWatch();
    document.documentElement.style.removeProperty("--ombra-vt-pointer-events");
    reclaimHeroMorph();
    reclaimViewTransitionOpening();
    driverRef.current = resolveMorphEngine(sessionEngine(), reducedRef.current);
    skipViewTransition(vtRef.current);

    const trigger = triggerAt(indexRef.current);
    const thumb = thumbAt(indexRef.current);
    // Like the open, a trigger with no media to land on is no morph target.
    const canMorph = trigger && thumb ? mostlyVisible(trigger) : false;

    if (driverRef.current === "vt" && canMorph && thumb && !flightRef.current) {
      closeWithViewTransition(thumb);

      return;
    }

    // Same bail-out as open: an off-screen thumbnail, or a flight already in
    // the air, must fall through to FLIP/fade instead of staying on "vt".
    if (driverRef.current === "vt") driverRef.current = "flip";

    preserveFlightRef.current = flightRef.current !== null;
    tokenRef.current += 1;
    send({ type: "close-requested" });
  }

  function closeWithViewTransition(thumb: HTMLElement) {
    const token = ++tokenRef.current;
    const hero = heroAt(indexRef.current);
    const flick = flickRef.current;

    flickRef.current = 0;

    const from = hero ? boxFromRect(hero.getBoundingClientRect()) : null;

    vtClosingRef.current = true;

    const landing = screenBox(thumb);
    const velocity = from ? releaseVelocity(flick, from, landing) : 0;

    const timing = morphTiming(420, velocity);

    beginSample("close");
    document.documentElement.style.setProperty("--ombra-vt-duration", `${timing.duration}ms`);
    document.documentElement.style.setProperty("--ombra-vt-easing", timing.easing);

    nameSharedElement(hero);

    const hideViewer = () => {
      unnameSharedElement(hero);

      // The root unmounts the dialog in this same synchronous commit.
      flushSync(() => {
        send({ type: "closed" });
      });
    };

    const flyToThumb = () => {
      revealElement(thumb.parentElement instanceof HTMLElement ? thumb.parentElement : thumb);
      nameSharedElement(thumb);
    };

    const transition = runViewTransition(
      () => afterUpdate(hideViewer, flyToThumb),
      viewTransitionSkipped,
    );

    vtRef.current = transition;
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

    void transition?.finished.then(
      () => {
        unnameSharedElement(thumb);

        if (tokenRef.current !== token) return;

        stopCloseInput();
        vtClosingRef.current = false;
        endSample();
        vtRef.current = null;
        document.documentElement.style.setProperty("--ombra-pull-live", "0");
      },
      () => {
        unnameSharedElement(thumb);

        if (tokenRef.current !== token) return;

        stopCloseInput();
        vtClosingRef.current = false;
        endSample();
        vtRef.current = null;
      },
    );
  }

  function goTo(nextIndex: number, behavior: ScrollBehavior) {
    const itemId = idsRef.current[nextIndex];

    if (itemId !== undefined) navigateTo(rootRef.current, itemId, behavior);
  }

  /** Goes one photo back or forward from where navigation is heading. */
  function step(by: -1 | 1) {
    stepFrom(rootRef.current, by, reducedRef.current ? "auto" : "smooth");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const key = viewerKey(event.key, zoomRef.current.zoomed, rtl);

    if (!key || !viewerShortcut(event, viewerKeyAxis(key))) return;

    event.preventDefault();

    switch (key.action) {
      case "step":
        step(key.by);
        break;
      case "first":
        goTo(0, "auto");
        break;
      case "last":
        goTo(count - 1, "auto");
        break;
      case "pan":
        zoomRef.current.panBy(key.x * KEY_PAN_PX, key.y * KEY_PAN_PX);
        break;
      case "zoom-in":
        zoomRef.current.zoomIn();
        break;
      case "zoom-out":
        zoomRef.current.zoomOut();
        break;
      case "zoom-home":
        zoomRef.current.home();
        break;
    }
  }

  return {
    phase,
    open,
    /** The active photo's position in the collection. */
    index,
    count,
    pulling,
    backdropProps: {
      ref: bindBackdrop,
      className: cn(phase === "closing" && "pointer-events-none"),
    },
    contentProps: {
      ref: bindPopup,
      "data-engine": effective,
      "data-phase": phase,
      "data-chrome": chrome,
      "data-zoomed": zoom.zoomed ? "true" : "false",
      "data-pulling": pulling ? "true" : "false",
      finalFocus: () => focusTarget() ?? true,
      onKeyDown,
      className: cn(phase === "closing" && "pointer-events-none"),
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
