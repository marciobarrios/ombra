import type { FrameSample, MorphEngine } from "./types";

/**
 * Whether the viewer may step down to a cheaper morph on a device that cannot keep up:
 * `auto` (the default) watches the first morphs, `off` always runs the requested one.
 */
export type OmbraMorphFallback = "auto" | "off";

/** A frame this long or longer is a visible stall, even at 30 Hz (Low Power Mode). */
export const LONG_FRAME_MS = 50;

/** Only this many morphs are judged, so the engine settles early and stays put. */
export const JUDGED_MORPHS = 2;

/** A morph cut short before this says too little about the device, and is not judged. */
const MIN_JUDGED_MS = 200;

export type MorphFallbackState = {
  /** Morphs that ran FLIP or a view transition and have been judged. */
  judged: number;
  /** The richest engine the session still runs, or null while nothing has failed. */
  ceiling: MorphEngine | null;
};

export type MorphFallbackAction =
  | { type: "morph-ended"; engine: MorphEngine; sample: FrameSample; elapsedMs: number }
  | { type: "view-transition-skipped" };

export const initialMorphFallback: MorphFallbackState = { judged: 0, ceiling: null };

const rank: Record<MorphEngine, number> = { fade: 0, flip: 1, vt: 2 };

const cheaper: Record<MorphEngine, MorphEngine> = { vt: "flip", flip: "fade", fade: "fade" };

/**
 * Whether a morph's frames show the device falling behind: a quarter or more of the frames
 * between the first and the last are long (at least two), or its time over the frames it
 * drew averages a long one. The time is the morph's, since a stalled thread samples few gaps.
 * The first and last frames carry start-up and settle cost, so they only count in the average.
 */
export function morphJanky(sample: FrameSample, elapsedMs: number): boolean {
  const { deltas } = sample;

  if (elapsedMs / Math.max(1, deltas.length) >= LONG_FRAME_MS) return true;

  const middle = deltas.slice(1, -1);
  const long = middle.filter((delta) => delta >= LONG_FRAME_MS).length;

  return long >= Math.max(2, Math.ceil(middle.length / 4));
}

function lowerCeiling(state: MorphFallbackState, engine: MorphEngine): MorphEngine {
  const next = cheaper[engine];

  if (state.ceiling !== null && rank[state.ceiling] <= rank[next]) return state.ceiling;

  return next;
}

/**
 * Steps the session down one engine when one of its first morphs is janky (a view transition
 * to FLIP, FLIP to a fade), and to FLIP whenever the browser skips a view transition. Fades,
 * and morphs cut short, are not judged. Returns the same state when nothing changes.
 */
export function morphFallbackReducer(
  state: MorphFallbackState,
  action: MorphFallbackAction,
): MorphFallbackState {
  switch (action.type) {
    case "morph-ended": {
      if (action.engine === "fade" || state.judged >= JUDGED_MORPHS) return state;

      if (action.elapsedMs < MIN_JUDGED_MS) return state;

      const judged = state.judged + 1;

      if (!morphJanky(action.sample, action.elapsedMs)) return { ...state, judged };

      return { judged, ceiling: lowerCeiling(state, action.engine) };
    }

    case "view-transition-skipped": {
      const ceiling = lowerCeiling(state, "vt");

      return ceiling === state.ceiling ? state : { ...state, ceiling };
    }
  }
}

/** The engine a session runs for `requested`: never richer than the ceiling, unless forced. */
export function sessionMorphEngine(
  requested: MorphEngine,
  state: MorphFallbackState,
  fallback: OmbraMorphFallback,
): MorphEngine {
  if (fallback === "off" || state.ceiling === null) return requested;

  return rank[requested] > rank[state.ceiling] ? state.ceiling : requested;
}

// One judgement per page: a device that fell behind in one gallery falls behind in the next.
let session = initialMorphFallback;
const listeners = new Set<() => void>();

/**
 * Reports a morph's outcome. An automated browser (`navigator.webdriver`), such as an
 * end-to-end test on a CI runner, is not judged: its frame times say nothing about the
 * person's device, and a fallback there would change what the test sees.
 */
export function reportMorphFallback(action: MorphFallbackAction): void {
  if (typeof navigator !== "undefined" && navigator.webdriver) return;

  const next = morphFallbackReducer(session, action);

  if (next === session) return;

  session = next;

  for (const listener of listeners) listener();
}

export function morphFallbackSnapshot(): MorphFallbackState {
  return session;
}

export function serverMorphFallbackSnapshot(): MorphFallbackState {
  return initialMorphFallback;
}

export function subscribeMorphFallback(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
