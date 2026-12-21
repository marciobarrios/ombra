"use client";

import { cn } from "cn";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";

import { attachChromeTap, chromeReducer } from "@ombra/core/chrome-tap";
import { isOpen } from "@ombra/core/gallery-state";
import { restsOnSlide } from "@ombra/core/geometry";
import { viewerKey, viewerKeyAxis } from "@ombra/core/gesture-arbitration";
import { createMorphDriver } from "@ombra/core/morph-driver";
import type { MorphDriver, MorphSettings } from "@ombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  serverMorphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@ombra/core/morph-fallback";
import { fitToVisualViewport, guardPageZoom } from "@ombra/core/page-zoom-guard";
import type { FrameSample, MorphEngine, MorphKind } from "@ombra/core/types";
import type { ZoomLimit } from "@ombra/core/zoom";

import { navigateTo, stepFrom, viewerShortcut } from "./ombra-controls";
import { useOmbraRoot } from "./ombra-root";
import type { OmbraRootActions } from "./ombra-root";
import { usePull } from "./use-pull";
import { useReducedMotion } from "./use-reduced-motion";
import { useReducerWithBailout } from "./use-reducer-with-bailout";
import { useZoom } from "./use-zoom";
import type { ZoomControls } from "./use-zoom";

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

// React's Fast Refresh keeps state, and with it a driver running the code from before the edit.
// This remounts the viewer instead:
// @refresh reset
type ViewerDriver = {
  driver: MorphDriver;
  /** Hands the driver what this commit rendered, before anything reads it. */
  update: (root: OmbraRootActions, settings: MorphSettings, zoomHome: () => void) => void;
};

/** The core's driver over a root, committing with `flushSync` inside a view transition. */
function createViewerDriver(root: OmbraRootActions, first: MorphSettings): ViewerDriver {
  const parts = { current: root };
  const settings = { current: first };
  let home = () => {};

  return {
    driver: createMorphDriver({
      settings,
      parts,
      send: (action) => parts.current.send(action),
      commit: (action) => flushSync(() => parts.current.send(action)),
      zoomHome: () => home(),
    }),
    update: (latestRoot, latest, zoomHome) => {
      parts.current = latestRoot;
      settings.current = latest;
      home = zoomHome;
    },
  };
}

/** For a value read on every render that announces no change of its own. */
const tellsNobody = () => () => {};

function keepViewerDriver(viewer: ViewerDriver): ViewerDriver {
  return viewer;
}

/**
 * Runs the core's morph driver (`createMorphDriver`) for the open and close, wires the pull to
 * dismiss and the zoom to it, and finds the photos through the parts. `OmbraSlides` supplies the
 * track, each `OmbraSlide` its snap box and each `OmbraMedia` the box a morph lands on.
 * `OmbraPortal` runs it, and `OmbraBackdrop` and `OmbraContent` take its props, so a composition
 * never calls it.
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
  const { state: gallery } = root;
  const { phase, activeId, epoch: animEpoch, itemIds: ids } = gallery;

  // Positions still address the parts' DOM lists; the active ID chooses which one.
  const index = Math.max(0, activeId === null ? 0 : ids.indexOf(activeId));

  const open = isOpen(gallery);
  const [chrome, sendChrome] = useReducerWithBailout(chromeReducer, "shown");
  const chromeRef = useRef(chrome);

  // The pull hook listens on the track, so the viewer renders again when it mounts.
  const trackNode = useSyncExternalStore(
    root.subscribeSlides,
    () => root.slides()?.element ?? null,
    () => null,
  );

  const trackRef = useRef<HTMLElement | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const stopChromeRef = useRef<(() => void) | null>(null);
  const toggleChromeRef = useRef<() => void>(() => {});
  const zoomGestureRef = useRef(false);
  // True while a pull holds the photo. The zoom reads it to leave a pinch alone.
  const pullGestureRef = useRef(false);
  const seenId = useRef(activeId);
  const rootRef = useRef(root);
  const zoomRef = useRef<ZoomControls | null>(null);

  const latest: MorphSettings = {
    phase,
    ids,
    index,
    engine: root.morph,
    fallback: fallbackMode,
    reduced,
    slow,
    spring,
    onFrameSample,
  };

  const settingsRef = useRef(latest);

  // Made once and kept while the viewer is mounted: a new one would forget a photo in the air.
  // A reducer's first state holds it, since React may drop a memo.
  const [{ driver, update }] = useReducer(keepViewerDriver, null, () =>
    createViewerDriver(root, latest),
  );

  const toggleChrome = () => {
    if (settingsRef.current.phase !== "open") return;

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

  const effective: MorphEngine = reduced ? "fade" : engine;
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
        const itemId = settingsRef.current.ids[settingsRef.current.index];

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
        const itemId = settingsRef.current.ids[settingsRef.current.index];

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
          slides.centred() === settingsRef.current.ids[settingsRef.current.index]
        );
      },
      set current(_: boolean) {},
    }),
    [],
  );

  const settleTrack = () => {
    rootRef.current.slides()?.settle();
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
    driver.pinchOut,
  );

  // A layout effect or a ref callback of this same commit already reads these.
  useInsertionEffect(() => {
    settingsRef.current = latest;
    update(root, latest, zoom.home);
    rootRef.current = root;
    trackRef.current = trackNode;
    chromeRef.current = chrome;
    toggleChromeRef.current = toggleChrome;
    zoomRef.current = zoom;
  });

  // Before the morph layout effects, so FLIP measures the viewer where it is shown.
  useLayoutEffect(() => (open ? guardPageZoom(popupRef) : undefined), [open]);

  // A FLIP or fade opening can be cut by a vertical drag. A view transition opening
  // hands its presses to the root, which already dismisses as an outside press.
  // The engine is chosen just before the phase changes, so each render reads it again. A plain
  // call could be cached by the React Compiler.
  const running = useSyncExternalStore(tellsNobody, driver.engine, driver.engine);
  const pullCutsOpening = phase === "opening" && running !== "vt";

  const pulling = usePull(
    trackNode,
    (phase === "open" || pullCutsOpening) && !zoom.zoomed,
    pullCutsOpening,
    settledRef,
    reduced,
    slow,
    spring,
    driver.dismiss,
    pullGestureRef,
  );

  // The zoom actions drive the viewer's zoom through the root, and hear when it crosses
  // its fitted size.
  const { zoomed } = zoom;

  useLayoutEffect(() => {
    const controlsRef = root.zoomControlsRef;

    controlsRef.current = {
      zoomIn: () => zoomRef.current?.zoomIn(),
      zoomOut: () => zoomRef.current?.zoomOut(),
      reset: () => zoomRef.current?.reset(),
      home: () => zoomRef.current?.home(),
      zoomed: () => zoomed,
    };
    root.notifyZoom();

    return () => {
      controlsRef.current = null;
      root.notifyZoom();
    };
  }, [zoomed, root.zoomControlsRef, root.notifyZoom]);

  // A zoom gesture owns the track's scroll position, and a zoomed photo stays where it is.
  useLayoutEffect(() => {
    const holdRef = root.trackHoldRef;

    holdRef.current = () => {
      if (zoomGestureRef.current) return "gesture";

      return zoomRef.current?.zoomed ? "zoomed" : "free";
    };

    return () => {
      holdRef.current = null;
    };
  }, [root.trackHoldRef]);

  useLayoutEffect(() => {
    if (seenId.current === activeId) return;

    seenId.current = activeId;
    zoomRef.current?.reset();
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

    if (previous !== null && previous !== zoomSurface) zoomRef.current?.reset();
  }, [zoomSurface]);

  useImperativeHandle(root.driverRef, () => driver, [driver]);

  const bindBackdrop = useCallback(
    (node: HTMLDivElement | null) => {
      driver.mount("backdrop", node);
    },
    [driver],
  );

  const bindPopup = useCallback(
    (node: HTMLDivElement | null) => {
      stopChromeRef.current?.();
      stopChromeRef.current = null;
      popupRef.current = node;

      if (node) {
        fitToVisualViewport(node);
        stopChromeRef.current = attachChromeTap(
          node,
          () => toggleChromeRef.current(),
          () => settingsRef.current.phase === "open",
        );
      }

      driver.mount("popup", node);
    },
    [driver],
  );

  useLayoutEffect(() => {
    if (phase === "opening" || phase === "closed") sendChrome({ type: "chrome-reset" });
  }, [phase, sendChrome]);

  // The epoch restarts a morph whose phase did not change, such as a reversed close.
  useLayoutEffect(() => driver.run(phase), [driver, phase, animEpoch]);

  useLayoutEffect(() => () => driver.destroy(), [driver]);

  const viewing = phase !== "closed";

  useEffect(() => (viewing ? driver.watchInput() : undefined), [driver, viewing]);

  function goTo(nextIndex: number, behavior: ScrollBehavior) {
    const itemId = ids[nextIndex];

    if (itemId !== undefined) navigateTo(root, itemId, behavior);
  }

  /** Goes one photo back or forward from where navigation is heading. */
  function step(by: -1 | 1) {
    stepFrom(root, by, reduced ? "auto" : "smooth");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const key = viewerKey(event.key, zoom.zoomed, rtl);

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
        zoom.panBy(key.x * KEY_PAN_PX, key.y * KEY_PAN_PX);
        break;
      case "zoom-in":
        zoom.zoomIn();
        break;
      case "zoom-out":
        zoom.zoomOut();
        break;
      case "zoom-home":
        zoom.home();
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
      finalFocus: () => driver.focusTarget() ?? true,
      onKeyDown,
      className: cn(phase === "closing" && "pointer-events-none"),
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
