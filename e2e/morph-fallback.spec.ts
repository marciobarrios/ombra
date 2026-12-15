import { expect, test } from "@playwright/test";

import { summarizeFrames } from "../registry/ombra/frame-sampler";
import {
  initialMorphFallback,
  morphFallbackReducer,
  morphJanky,
  sessionMorphEngine,
} from "../registry/ombra/morph-fallback";
import type { MorphFallbackState } from "../registry/ombra/morph-fallback";

/** A 420 ms morph at 60 Hz with `long` frames of 80 ms in its middle. */
function morph(long = 0) {
  const deltas = Array.from({ length: 25 }, () => 16.7);

  for (let index = 0; index < long; index += 1) deltas[2 + index * 2] = 80;

  return summarizeFrames(deltas);
}

const smooth = morph();
const janky = morph(8);

test.describe("morph fallback", () => {
  test("judges frames, not the display's refresh rate", () => {
    expect(morphJanky(smooth, 420)).toBe(false);
    // Low Power Mode draws at 30 Hz: slower frames, none of them dropped.
    expect(morphJanky(summarizeFrames(Array.from({ length: 13 }, () => 33.4)), 420)).toBe(false);
    // A couple of hitches is a busy moment, not a slow device.
    expect(morphJanky(morph(2), 420)).toBe(false);
    expect(morphJanky(janky, 420)).toBe(true);
    // A morph drawn at a few frames a second, or once, never had a middle to judge.
    expect(morphJanky(summarizeFrames([120, 130, 125, 140]), 520)).toBe(true);
    expect(morphJanky(summarizeFrames([450]), 450)).toBe(true);
    // A stalled thread samples few gaps: the morph's own time counts, not the gaps' sum.
    expect(morphJanky(summarizeFrames([169]), 420)).toBe(true);
    // The first and last frames carry start-up and settle cost.
    expect(
      morphJanky(summarizeFrames([90, ...Array.from({ length: 23 }, () => 16.7), 90]), 560),
    ).toBe(false);
  });

  test("a morph cut short is not judged", () => {
    const cut = morphFallbackReducer(initialMorphFallback, {
      type: "morph-ended",
      engine: "flip",
      sample: summarizeFrames([60, 70]),
      elapsedMs: 130,
    });

    expect(cut).toBe(initialMorphFallback);
  });

  test("a janky morph among the first two steps down one engine", () => {
    const fromVt = morphFallbackReducer(initialMorphFallback, {
      type: "morph-ended",
      engine: "vt",
      sample: janky,
      elapsedMs: 420,
    });

    expect(fromVt).toEqual({ judged: 1, ceiling: "flip" });

    const fromFlip = morphFallbackReducer(fromVt, {
      type: "morph-ended",
      engine: "flip",
      sample: janky,
      elapsedMs: 420,
    });

    expect(fromFlip).toEqual({ judged: 2, ceiling: "fade" });
  });

  test("stops judging after two morphs, and never judges a fade", () => {
    const fade = morphFallbackReducer(initialMorphFallback, {
      type: "morph-ended",
      engine: "fade",
      sample: janky,
      elapsedMs: 420,
    });

    expect(fade).toBe(initialMorphFallback);

    let state: MorphFallbackState = initialMorphFallback;

    for (const sample of [smooth, smooth]) {
      state = morphFallbackReducer(state, {
        type: "morph-ended",
        engine: "flip",
        sample,
        elapsedMs: 420,
      });
    }

    expect(state).toEqual({ judged: 2, ceiling: null });

    const late = morphFallbackReducer(state, {
      type: "morph-ended",
      engine: "flip",
      sample: janky,
      elapsedMs: 420,
    });

    expect(late).toBe(state);
  });

  test("a skipped view transition drops to FLIP at any time, never back up", () => {
    const skipped = morphFallbackReducer(
      { judged: 2, ceiling: null },
      { type: "view-transition-skipped" },
    );

    expect(skipped).toEqual({ judged: 2, ceiling: "flip" });

    const faded: MorphFallbackState = { judged: 1, ceiling: "fade" };

    expect(morphFallbackReducer(faded, { type: "view-transition-skipped" })).toBe(faded);
    expect(
      morphFallbackReducer(faded, {
        type: "morph-ended",
        engine: "vt",
        sample: janky,
        elapsedMs: 420,
      }).ceiling,
    ).toBe("fade");
  });

  test("the session runs no richer than its ceiling, unless the mode is forced", () => {
    const flip: MorphFallbackState = { judged: 1, ceiling: "flip" };

    expect(sessionMorphEngine("vt", initialMorphFallback, "auto")).toBe("vt");
    expect(sessionMorphEngine("vt", flip, "auto")).toBe("flip");
    expect(sessionMorphEngine("flip", flip, "auto")).toBe("flip");
    expect(sessionMorphEngine("fade", flip, "auto")).toBe("fade");
    expect(sessionMorphEngine("vt", { judged: 2, ceiling: "fade" }, "auto")).toBe("fade");
    // `morphFallback="off"` forces the requested morph.
    expect(sessionMorphEngine("vt", { judged: 2, ceiling: "fade" }, "off")).toBe("vt");
    expect(sessionMorphEngine("flip", flip, "off")).toBe("flip");
  });
});
