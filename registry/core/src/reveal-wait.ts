// How a close waits for a trigger the page has to bring back, such as a row a virtualized list
// unmounted. The root asks the consumer to reveal the item; this decides, frame by frame,
// whether the close keeps waiting, lands on the trigger, or gives up and fades.

import type { Box } from "./types";

/** What `OmbraRoot`'s `revealItem` may return. */
export type RevealResult = void | Promise<void> | false;

/** How long a close waits for the trigger, from the moment it asks. */
export const REVEAL_TIMEOUT_MS = 1000;

/** Frames the trigger's box must hold still before the close lands on it. */
export const STEADY_FRAMES = 2;

/** Pixels a box may move between frames and still count as still. */
const STEADY_PX = 0.5;

export type RevealWait = {
  /** False while a Promise the callback returned has not settled. */
  answered: boolean;
  /** The trigger's box on the last frame, or null while it has none. */
  box: Box | null;
  /** Frames in a row the box has held still. */
  steady: number;
};

export type RevealVerdict = "wait" | "land" | "fade";

/** One frame's outcome: the wait to carry into the next frame, and what to do now. */
export type RevealFrame = { wait: RevealWait; verdict: RevealVerdict };

/**
 * What a callback's return value means: `false` refuses, so the close fades at once; a
 * Promise is pending until it settles; anything else has answered.
 */
export type RevealAnswer = "answered" | "pending" | "refused";

export function revealAnswer(result: RevealResult): RevealAnswer {
  if (result === false) return "refused";

  return result instanceof Promise ? "pending" : "answered";
}

/** The wait before its first frame. A pending answer waits for its Promise as well. */
export function startRevealWait(answer: "answered" | "pending"): RevealWait {
  return { answered: answer === "answered", box: null, steady: 0 };
}

function sameBox(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) < STEADY_PX &&
    Math.abs(a.y - b.y) < STEADY_PX &&
    Math.abs(a.width - b.width) < STEADY_PX &&
    Math.abs(a.height - b.height) < STEADY_PX
  );
}

/**
 * One frame of the wait. `box` is the trigger's thumbnail box this frame, or null while no
 * trigger is rendered. Lands once the callback has answered and the box has held still for
 * `STEADY_FRAMES`; fades once `elapsed` passes the timeout.
 */
export function revealStep(
  wait: RevealWait,
  frame: { elapsed: number; box: Box | null },
): RevealFrame {
  const steady =
    frame.box !== null && wait.box !== null && sameBox(frame.box, wait.box) ? wait.steady + 1 : 0;

  const next: RevealWait = { answered: wait.answered, box: frame.box, steady };

  if (wait.answered && steady >= STEADY_FRAMES) return { wait: next, verdict: "land" };

  if (frame.elapsed >= REVEAL_TIMEOUT_MS) return { wait: next, verdict: "fade" };

  return { wait: next, verdict: "wait" };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
