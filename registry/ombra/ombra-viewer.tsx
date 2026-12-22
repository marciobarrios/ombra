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
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { flushSync } from "react-dom";

import { chromeReducer } from "@ombra/core/chrome-tap";
import type { ChromeAction, ChromeVisibility } from "@ombra/core/chrome-tap";
import { isOpen } from "@ombra/core/gallery-state";
import type { MorphSettings } from "@ombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  serverMorphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@ombra/core/morph-fallback";
import type { Cell } from "@ombra/core/live";
import type { FrameSample, MorphEngine, MorphKind } from "@ombra/core/types";
import { createViewer } from "@ombra/core/viewer";
import type { Viewer } from "@ombra/core/viewer";

import { useOmbraRoot } from "./ombra-root";
import type { OmbraRootContextValue } from "./ombra-root";
import { useReducedMotion } from "./use-reduced-motion";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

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

// React's Fast Refresh keeps state, and with it a viewer running the code from before the edit.
// This remounts the viewer instead:
// @refresh reset
type ViewerHandle = {
  viewer: Viewer;
  /** Hands the viewer what this commit rendered, before anything reads it. */
  update: (root: OmbraRootContextValue, settings: MorphSettings, chrome: ChromeVisibility) => void;
};

type GestureState = { zoomed: boolean; pulling: boolean };

type GestureAction =
  | { type: "zoom-entered" }
  | { type: "zoom-left" }
  | { type: "pull-started" }
  | { type: "pull-ended" };

/**
 * Whether the photo rests above its fitted size, and whether a pull holds it. Only a crossing of
 * either line changes the state: the same object comes back otherwise.
 */
function gestureReducer(state: GestureState, action: GestureAction): GestureState {
  const zoomed = action.type === "zoom-entered" || (state.zoomed && action.type !== "zoom-left");

  const pulling = action.type === "pull-started" || (state.pulling && action.type !== "pull-ended");

  return zoomed === state.zoomed && pulling === state.pulling ? state : { zoomed, pulling };
}

/** The core's viewer over a root, committing with `flushSync` inside a view transition. */
function createViewerHandle(
  root: OmbraRootContextValue,
  first: MorphSettings,
  sendChrome: (action: ChromeAction) => void,
  sendGesture: (action: GestureAction) => void,
): ViewerHandle {
  const parts = { current: root };
  const settings = { current: first };
  const chrome: Cell<ChromeVisibility> = { current: "shown" };

  return {
    viewer: createViewer({
      settings,
      parts,
      chrome,
      sendChrome,
      send: (action) => parts.current.send(action),
      commit: (action) => flushSync(() => parts.current.send(action)),
      onZoomChange: (above) => sendGesture({ type: above ? "zoom-entered" : "zoom-left" }),
      onPullChange: (held) => sendGesture({ type: held ? "pull-started" : "pull-ended" }),
    }),
    update: (latestRoot, latest, shown) => {
      parts.current = latestRoot;
      settings.current = latest;
      chrome.current = shown;
    },
  };
}

function keepViewerHandle(handle: ViewerHandle): ViewerHandle {
  return handle;
}

/**
 * Runs the core's viewer (`createViewer`): the open and close morphs, the zoom, the pull to
 * dismiss, the keyboard and the chrome. It finds the photos through the parts. `OmbraSlides`
 * supplies the track, each `OmbraSlide` its snap box and each `OmbraMedia` the box a morph lands
 * on. `OmbraPortal` runs it, and `OmbraBackdrop` and `OmbraContent` take its props, so a
 * composition never calls it.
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

  // Pan and pinch frames that stay on one side of the line are dropped before they render.
  const [{ zoomed, pulling }, sendGesture] = useReducerWithBailout(gestureReducer, {
    zoomed: false,
    pulling: false,
  });

  // The viewer binds the gestures to the track, so it renders again when the track mounts.
  useSyncExternalStore(
    root.subscribeSlides,
    () => root.slides()?.element ?? null,
    () => null,
  );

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

  // Made once and kept while the viewer is mounted: a new one would forget a photo in the air.
  // A reducer's first state holds it, since React may drop a memo.
  const [{ viewer, update }] = useReducer(keepViewerHandle, null, () =>
    createViewerHandle(root, latest, sendChrome, sendGesture),
  );

  const { driver } = viewer;
  const effective: MorphEngine = reduced ? "fade" : engine;
  const count = ids.length;

  // A layout effect or a ref callback of this same commit already reads these.
  useInsertionEffect(() => {
    update(root, latest, chrome);
  });

  // Before the morph layout effects, so FLIP measures the viewer where it is shown.
  useLayoutEffect(() => (open ? viewer.guardPageZoom() : undefined), [open, viewer]);

  // The zoom actions drive the viewer's zoom through the root, and hear when it crosses
  // its fitted size.
  useLayoutEffect(() => {
    const controlsRef = root.zoomControlsRef;

    controlsRef.current = { ...viewer.zoom, zoomed: () => zoomed };
    root.notifyZoom();

    return () => {
      controlsRef.current = null;
      root.notifyZoom();
    };
  }, [zoomed, viewer, root.zoomControlsRef, root.notifyZoom]);

  // A zoom gesture owns the track's scroll position, and a zoomed photo stays where it is.
  useLayoutEffect(() => {
    const holdRef = root.trackHoldRef;

    holdRef.current = viewer.trackHold;

    return () => {
      holdRef.current = null;
    };
  }, [viewer, root.trackHoldRef]);

  // The active slide's zoom surface. When it changes, the viewer hears of it in `rendered`.
  useSyncExternalStore(
    root.subscribeZoom,
    () => (activeId === null ? null : root.zoomFor(activeId)),
    () => null,
  );

  useLayoutEffect(() => {
    viewer.rendered(activeId);
  });

  useImperativeHandle(root.driverRef, () => driver, [driver]);

  const bindBackdrop = useCallback(
    (node: HTMLDivElement | null) => {
      driver.mount("backdrop", node);
    },
    [driver],
  );

  // The epoch restarts a morph whose phase did not change, such as a reversed close.
  useLayoutEffect(() => driver.run(phase), [driver, phase, animEpoch]);

  useLayoutEffect(() => () => driver.destroy(), [driver]);

  useEffect(() => {
    viewer.bindGestures();
  });

  useEffect(() => () => viewer.unbindGestures(), [viewer]);

  const viewing = phase !== "closed";

  useEffect(() => (viewing ? driver.watchInput() : undefined), [driver, viewing]);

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
      ref: viewer.mountPopup,
      "data-engine": effective,
      "data-phase": phase,
      "data-chrome": chrome,
      "data-zoomed": zoomed ? "true" : "false",
      "data-pulling": pulling ? "true" : "false",
      finalFocus: () => driver.focusTarget() ?? true,
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        viewer.keydown(event.nativeEvent, event.currentTarget);

        // So a React handler above the viewer sees the key as handled.
        if (event.nativeEvent.defaultPrevented) event.preventDefault();
      },
      className: cn(phase === "closing" && "pointer-events-none"),
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
