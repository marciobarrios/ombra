"use client";

import { useCallback, useEffect, useInsertionEffect, useRef } from "react";
import type { RefObject } from "react";

import { createZoom } from "@useombra/core/zoom";
import type { PinchOut, ZoomController, ZoomLimit, ZoomSettings } from "@useombra/core/zoom";

import { useReducerWithBailout } from "./use-reducer-with-bailout";

export type { PinchOut, ZoomLimit };

type ZoomAction = { type: "zoom-entered" } | { type: "zoom-left" };

/** Whether the photo rests above its fitted size. Only a crossing of that line is an action. */
function zoomReducer(_zoomed: boolean, action: ZoomAction): boolean {
  return action.type === "zoom-entered";
}

export type ZoomControls = {
  zoomed: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  home: () => void;
  panBy: (dx: number, dy: number) => void;
};

// Without a pull or a track that reports its rest, a pinch is never held back.
const NEVER_PULLING: RefObject<boolean> = { current: false };
const ALWAYS_RESTED: RefObject<boolean> = { current: true };
const NO_LIMIT: RefObject<ZoomLimit | null> = { current: null };

/** Runs the core's zoom (`createZoom`) on a track, and renders when the photo leaves its fit. */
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
  const latest: ZoomSettings = { enabled, onSettled, spring, slow, reduced, pinchOut };
  const settings = useRef(latest);
  const controller = useRef<ZoomController | null>(null);
  // Pan and pinch frames that stay on one side of the line are dropped before they render.
  const [zoomed, dispatchZoom] = useReducerWithBailout(zoomReducer, false);

  useInsertionEffect(() => {
    settings.current = latest;
  });

  // Made once, by the first effect or a press before it, and kept while the hook is mounted: a
  // new one would forget the photo's pose.
  const obtain = useCallback((): ZoomController => {
    controller.current ??= createZoom({
      settings,
      track: trackRef,
      layer: layerRef,
      gesture: gestureRef,
      pulling: pullingRef,
      rested: restedRef,
      limit: limitRef,
      onZoomChange: (above) => dispatchZoom({ type: above ? "zoom-entered" : "zoom-left" }),
    });

    return controller.current;
  }, [dispatchZoom, gestureRef, layerRef, limitRef, pullingRef, restedRef, trackRef]);

  useEffect(
    () => () => {
      controller.current?.destroy();
      controller.current = null;
    },
    [],
  );

  // The controller loads the gestures once the page is idle, so it exists from the mount on.
  useEffect(() => {
    const zoom = obtain();

    if (!enabled) {
      zoom.reset();

      return;
    }

    return trackRef.current ? zoom.attach(trackRef.current) : undefined;
  }, [enabled, obtain, trackRef]);

  const zoomIn = useCallback(() => obtain().zoomIn(), [obtain]);
  const zoomOut = useCallback(() => obtain().zoomOut(), [obtain]);
  const reset = useCallback(() => controller.current?.reset(), []);
  const home = useCallback(() => controller.current?.home(), []);
  const panBy = useCallback((dx: number, dy: number) => controller.current?.panBy(dx, dy), []);

  return { zoomed, zoomIn, zoomOut, reset, home, panBy };
}

// From Ombra 0.1.0, item @ombra/ombra-zoom. Upgrade guide: https://www.useombra.dev/docs/upgrading
