import { expect, test } from "@playwright/test";

import {
  REVEAL_TIMEOUT_MS,
  STEADY_FRAMES,
  revealAnswer,
  revealStep,
  startRevealWait,
} from "../registry/ombra/reveal-wait";
import type { RevealVerdict, RevealWait } from "../registry/ombra/reveal-wait";
import type { Box } from "../registry/ombra/types";

// MAR-465: a close whose trigger a virtualized list unmounted asks the page to reveal it,
// then waits for the trigger to arrive and hold still before it morphs onto it.

const tile: Box = { x: 20, y: 300, width: 120, height: 90 };

/** Runs frames 16ms apart and returns each frame's verdict. */
function run(wait: RevealWait, boxes: (Box | null)[], start = 0): RevealVerdict[] {
  let current = wait;

  return boxes.map((box, frame) => {
    const step = revealStep(current, { elapsed: start + frame * 16, box });

    current = step.wait;

    return step.verdict;
  });
}

test.describe("reveal wait", () => {
  test("reads the callback's return value", () => {
    expect(revealAnswer(undefined)).toBe("answered");
    expect(revealAnswer(false)).toBe("refused");
    expect(revealAnswer(Promise.resolve())).toBe("pending");
  });

  test("lands once the trigger arrives and holds still", () => {
    const verdicts = run(startRevealWait("answered"), [null, null, tile, tile, tile]);

    expect(verdicts).toEqual(["wait", "wait", "wait", "wait", "land"]);
    expect(STEADY_FRAMES).toBe(2);
  });

  test("keeps waiting while the trigger's box still moves", () => {
    const moved = { ...tile, y: tile.y - 40 };
    const verdicts = run(startRevealWait("answered"), [tile, moved, moved, moved]);

    expect(verdicts).toEqual(["wait", "wait", "wait", "land"]);
  });

  test("waits for a pending Promise even once the trigger holds still", () => {
    let wait = startRevealWait("pending");

    for (let frame = 0; frame < 5; frame += 1) {
      const step = revealStep(wait, { elapsed: frame * 16, box: tile });

      expect(step.verdict).toBe("wait");
      wait = step.wait;
    }

    // The Promise settles: the box has been still all along, so the next frame lands.
    wait = { ...wait, answered: true };
    expect(revealStep(wait, { elapsed: 96, box: tile }).verdict).toBe("land");
  });

  test("fades when no trigger arrives in time", () => {
    const wait = startRevealWait("answered");

    expect(revealStep(wait, { elapsed: REVEAL_TIMEOUT_MS - 1, box: null }).verdict).toBe("wait");
    expect(revealStep(wait, { elapsed: REVEAL_TIMEOUT_MS, box: null }).verdict).toBe("fade");
  });

  test("fades when a Promise is still pending at the timeout", () => {
    const wait = { ...startRevealWait("pending"), box: tile, steady: 4 };

    expect(revealStep(wait, { elapsed: REVEAL_TIMEOUT_MS, box: tile }).verdict).toBe("fade");
  });

  test("a trigger that leaves again starts the count over", () => {
    const verdicts = run(startRevealWait("answered"), [tile, tile, null, tile, tile, tile]);

    expect(verdicts).toEqual(["wait", "wait", "wait", "wait", "wait", "land"]);
  });
});
