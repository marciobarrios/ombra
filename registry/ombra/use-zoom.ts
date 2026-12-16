"use client";

import { useCallback, useEffect, useInsertionEffect, useRef } from "react";
import type { RefObject } from "react";

import { useReducerWithBailout } from "./use-reducer-with-bailout";
import type { ZoomEngine } from "./zoom-engine";

type ZoomAction = { type: "zoom-entered" } | { type: "zoom-left" };

/** Whether the photo rests above its fitted size. Only a crossing of that line is an action. */
function zoomReducer(_zoomed: boolean, action: ZoomAction): boolean {
  return action.type === "zoom-entered";
}

// Shared with the chrome tap, so the second tap of a double-tap zooms and does not
// also hide the controls.
export const DOUBLE_TAP_MS = 280;
export const DOUBLE_TAP_DISTANCE = 28;
export const TAP_SLOP = 12;

/** Where the browser has no idle callback, the load waits this long. */
const IDLE_FALLBACK_MS = 300;

export type ZoomControls = {
  zoomed: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  home: () => void;
  panBy: (dx: number, dy: number) => void;
};

/**
 * What limits the active photo's zoom: the media it scales, the file's natural width, and the
 * consumer's `maxScale` hint, if any.
 */
export type ZoomLimit = { media: HTMLElement; width: number; hint?: number | undefined };

/**
 * A pinch that shrinks the photo below its fitted size. Without it, the photo still shrinks
 * against resistance and springs back when the fingers lift.
 */
export type PinchOut = {
  /** The photo shrank or grew below fit: 0 at its fitted size, 1 at the smallest it goes. */
  move: (progress: number) => void;
  /** The fingers lifted past the close threshold. The photo stays where they left it. */
  close: () => void;
  /** The fingers lifted short of the threshold, and the photo springs back over `duration` ms. */
  back: (duration: number) => void;
};

type ZoomModule = typeof import("./zoom-engine");

let zoomModule: ZoomModule | null = null;
let zoomModuleLoad: Promise<ZoomModule> | null = null;

/**
 * Loads the zoom's gestures, which ship as their own chunk (MAR-600). `useZoom` starts this
 * once the page is idle after it mounts, and again when its track binds, so a pinch as the
 * first action finds them bound.
 */
export function loadZoomEngine(): Promise<ZoomModule> {
  if (zoomModuleLoad) return zoomModuleLoad;

  const load = import("./zoom-engine").then((loaded) => {
    zoomModule = loaded;

    return loaded;
  });

  // A failed load is tried again on the next call.
  load.catch(() => {
    if (zoomModuleLoad === load) zoomModuleLoad = null;
  });

  zoomModuleLoad = load;

  return zoomModuleLoad;
}

// Without a pull or a track that reports its rest, a pinch is never held back.
const NEVER_PULLING: RefObject<boolean> = { current: false };
const ALWAYS_RESTED: RefObject<boolean> = { current: true };
const NO_LIMIT: RefObject<ZoomLimit | null> = { current: null };

export function useZoom(
  trackRef: RefObject<HTMLElement | null>,
  layerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onSettled: () => void,
  spring: boolean,
  slow: boolean,
  reduced: boolean,
  gestureRef: RefObject<boolean>,
  pullingRef: RefObject<boolean> = NEVER_PULLING,
  restedRef: RefObject<boolean> = ALWAYS_RESTED,
  limitRef: RefObject<ZoomLimit | null> = NO_LIMIT,
  pinchOut?: PinchOut,
): ZoomControls {
  const enabledRef = useRef(enabled);
  const onSettledRef = useRef(onSettled);
  const springRef = useRef(spring);
  const slowRef = useRef(slow);
  const reducedRef = useRef(reduced);
  const pinchOutRef = useRef(pinchOut);
  const engineRef = useRef<ZoomEngine | null>(null);
  // Counts resets. A zoom press that waits on the load runs only if no reset came after it.
  const resets = useRef(0);
  // Pan and pinch frames that stay on one side of the line are dropped before they render.
  const [zoomed, dispatchZoom] = useReducerWithBailout(zoomReducer, false);

  useInsertionEffect(() => {
    enabledRef.current = enabled;
    onSettledRef.current = onSettled;
    springRef.current = spring;
    slowRef.current = slow;
    reducedRef.current = reduced;
    pinchOutRef.current = pinchOut;
  });

  /** The engine, made the first time it is needed once its module has loaded. */
  const engineFrom = useCallback(
    (loaded: ZoomModule): ZoomEngine => {
      engineRef.current ??= loaded.createZoomEngine({
        trackRef,
        layerRef,
        gestureRef,
        pullingRef,
        restedRef,
        limitRef,
        enabledRef,
        onSettledRef,
        springRef,
        slowRef,
        reducedRef,
        pinchOutRef,
        dispatchZoom,
      });

      return engineRef.current;
    },
    [dispatchZoom, gestureRef, layerRef, limitRef, pullingRef, restedRef, trackRef],
  );

  /**
   * Runs a zoom action now, or once the engine has loaded, unless a reset, a return home or an
   * unmount came first: a press from before a close or a slide change must not zoom the next one.
   */
  const withEngine = useCallback(
    (action: (engine: ZoomEngine) => void) => {
      if (zoomModule) {
        action(engineFrom(zoomModule));

        return;
      }

      const pressed = resets.current;

      void loadZoomEngine().then(
        (loaded) => {
          if (resets.current === pressed) action(engineFrom(loaded));
        },
        () => undefined,
      );
    },
    [engineFrom],
  );

  // Before any engine exists the photo sits at its fitted size, so there is nothing to undo
  // beyond a zoom press still waiting on the load.
  const reset = useCallback(() => {
    resets.current += 1;
    engineRef.current?.reset();
  }, []);

  const home = useCallback(() => {
    resets.current += 1;
    engineRef.current?.home();
  }, []);

  const panBy = useCallback((dx: number, dy: number) => engineRef.current?.panBy(dx, dy), []);
  const zoomIn = useCallback(() => withEngine((engine) => engine.zoomIn()), [withEngine]);
  const zoomOut = useCallback(() => withEngine((engine) => engine.zoomOut()), [withEngine]);

  // Loads the gestures once the page is idle, well before a first open can need them.
  useEffect(() => {
    const load = () => void loadZoomEngine().catch(() => undefined);

    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(load, IDLE_FALLBACK_MS);

      return () => clearTimeout(timer);
    }

    const idle = requestIdleCallback(load, { timeout: IDLE_FALLBACK_MS });

    return () => cancelIdleCallback(idle);
  }, []);

  useEffect(
    () => () => {
      resets.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (enabled) return;

    reset();
  }, [enabled, reset]);

  useEffect(() => {
    const track = trackRef.current;

    if (!track || !enabled) return;

    let detach: (() => void) | null = null;
    let bound = true;

    const bind = (loaded: ZoomModule) => {
      if (bound) detach = engineFrom(loaded).attach(track);
    };

    // Loaded already on every open after the first, so the gestures bind in this effect.
    if (zoomModule) bind(zoomModule);
    else void loadZoomEngine().then(bind, () => undefined);

    return () => {
      bound = false;
      detach?.();
    };
  }, [enabled, engineFrom, trackRef]);

  return { zoomed, zoomIn, zoomOut, reset, home, panBy };
}

// From Ombra 0.1.0, item @ombra/ombra-zoom. Upgrade guide: https://www.useombra.dev/docs/upgrading
