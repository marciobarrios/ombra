"use client";

import { useEffect, useInsertionEffect, useRef } from "react";
import type { RefObject } from "react";

import type { PullContext } from "./pull-engine";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

type PullEngine = typeof import("./pull-engine");

/** Where the browser has no idle callback, the load waits this long. */
const IDLE_FALLBACK_MS = 300;

let pullEngine: PullEngine | null = null;
let pullEngineLoad: Promise<PullEngine> | null = null;

/**
 * Loads the pull's gestures, which ship as their own chunk (MAR-600). The viewer starts this
 * once the page is idle after it mounts, and again as it opens, so a pull as the first action
 * finds them bound.
 */
export function loadPullEngine(): Promise<PullEngine> {
  if (pullEngineLoad) return pullEngineLoad;

  const load = import("./pull-engine").then((engine) => {
    pullEngine = engine;

    return engine;
  });

  // A failed load is tried again on the next call.
  load.catch(() => {
    if (pullEngineLoad === load) pullEngineLoad = null;
  });

  pullEngineLoad = load;

  return pullEngineLoad;
}

type PullAction = { type: "pull-started" } | { type: "pull-ended" };

/** True from the moment a drag locks to the vertical axis until the finger lifts. */
function pullReducer(_pulling: boolean, action: PullAction): boolean {
  return action.type === "pull-started";
}

/**
 * Pulls the viewer up or down to dismiss it. `--ombra-pull-live` is signed:
 * positive while the photo is pulled down, negative while it is pushed up.
 *
 * A finger or mouse drags with pointer events. A trackpad swipe arrives as wheel
 * events and drives the same pull, with the content following the fingers the way
 * a scroll does. It dismisses as soon as it crosses the threshold, because its
 * momentum keeps arriving after the fingers lift and would otherwise hold the pull.
 *
 * Takes the track element rather than a ref: an opening enables the pull before
 * the dialog portal has mounted the track, and the listeners must bind once it has.
 *
 * `pullingRef` is true while a pull holds the photo, synchronously, so the zoom hook
 * can leave a pinch alone without waiting for a render (see `gesture-arbitration.ts`).
 */
export function usePull(
  track: HTMLElement | null,
  enabled: boolean,
  opening: boolean,
  readyRef: RefObject<boolean>,
  reduced: boolean,
  slow: boolean,
  spring: boolean,
  onDismiss: (velocity: number) => void,
  pullingRefProp?: RefObject<boolean>,
): boolean {
  const ownPullingRef = useRef(false);
  const pullingRef = pullingRefProp ?? ownPullingRef;
  const enabledRef = useRef(enabled);
  const openingRef = useRef(opening);
  const reducedRef = useRef(reduced);
  const slowRef = useRef(slow);
  const springRef = useRef(spring);
  const onDismissRef = useRef(onDismiss);

  // When the last two wheel events anywhere on the page arrived, pinches aside.
  const wheelClock = useRef({
    previous: Number.NEGATIVE_INFINITY,
    latest: Number.NEGATIVE_INFINITY,
  });

  // A tap or swipe ends with `pull-ended` too, and the bail-out keeps it from rendering.
  const [pulling, dispatchPull] = useReducerWithBailout(pullReducer, false);

  useInsertionEffect(() => {
    enabledRef.current = enabled;
    openingRef.current = opening;
    reducedRef.current = reduced;
    slowRef.current = slow;
    springRef.current = spring;
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    const clock = wheelClock.current;

    // Capture on the window runs before the track's own listener, so `previous` is
    // the event before the one the track is handling.
    const tick = (event: WheelEvent) => {
      if (event.ctrlKey) return;

      clock.previous = clock.latest;
      clock.latest = event.timeStamp;
    };

    window.addEventListener("wheel", tick, { capture: true, passive: true });

    return () => window.removeEventListener("wheel", tick, { capture: true });
  }, []);

  // Loads the gestures once the page is idle, well before a first open can need them.
  useEffect(() => {
    const load = () => void loadPullEngine().catch(() => undefined);

    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(load, IDLE_FALLBACK_MS);

      return () => clearTimeout(timer);
    }

    const idle = requestIdleCallback(load, { timeout: IDLE_FALLBACK_MS });

    return () => cancelIdleCallback(idle);
  }, []);

  useEffect(() => {
    if (!track) return;

    const context: PullContext = {
      clock: wheelClock.current,
      pullingRef,
      enabledRef,
      openingRef,
      readyRef,
      reducedRef,
      slowRef,
      springRef,
      onDismissRef,
      dispatchPull,
    };

    let detach: (() => void) | null = null;
    let bound = true;

    const bind = (engine: PullEngine) => {
      if (bound) detach = engine.attachPull(track, context);
    };

    // Loaded already on every open after the first, so the listeners bind in this effect.
    if (pullEngine) bind(pullEngine);
    else void loadPullEngine().then(bind, () => undefined);

    return () => {
      bound = false;
      detach?.();
    };
  }, [track, enabled, pullingRef, readyRef, dispatchPull]);

  return pulling;
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
