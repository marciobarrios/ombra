"use client";

import { useEffect, useInsertionEffect, useRef } from "react";
import type { RefObject } from "react";

import { createPull } from "@useombra/core/pull";
import type { PullController, PullSettings } from "@useombra/core/pull";

import { useReducerWithBailout } from "./use-reducer-with-bailout";

type PullAction = { type: "pull-started" } | { type: "pull-ended" };

/** True from the moment a drag locks to the vertical axis until the finger lifts. */
function pullReducer(_pulling: boolean, action: PullAction): boolean {
  return action.type === "pull-started";
}

/**
 * Runs the core's pull to dismiss (`createPull`) on the track, and renders when a pull takes the
 * photo or lets it go.
 *
 * Takes the track element rather than a ref: an opening enables the pull before
 * the dialog portal has mounted the track, and the listeners must bind once it has.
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
  const latest: PullSettings = { enabled, opening, reduced, slow, spring, onDismiss };
  const settings = useRef(latest);
  const controller = useRef<PullController | null>(null);

  // A tap or swipe ends with `pull-ended` too, and the bail-out keeps it from rendering.
  const [pulling, dispatchPull] = useReducerWithBailout(pullReducer, false);

  useInsertionEffect(() => {
    settings.current = latest;
  });

  useEffect(() => {
    const pull = createPull({
      settings,
      ready: readyRef,
      pulling: pullingRef,
      onPullChange: (held) => dispatchPull({ type: held ? "pull-started" : "pull-ended" }),
    });

    controller.current = pull;

    return () => {
      pull.destroy();
      controller.current = null;
    };
  }, [pullingRef, readyRef, dispatchPull]);

  // Binds again when `enabled` changes, since a binding that dismissed ignores later drags. The
  // dependencies after it are the controller's own: a new one binds the track again.
  useEffect(
    () => (track ? controller.current?.attach(track) : undefined),
    [track, enabled, pullingRef, readyRef, dispatchPull],
  );

  return pulling;
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
