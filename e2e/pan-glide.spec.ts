import { expect, test } from "@playwright/test";

import { GLIDE_MIN_SPEED, panGlide, releaseVelocity } from "../registry/ombra/pan-glide";

// MAR-226: a pan of a zoomed photo let go with speed glides on, slows down and stops at the
// photo's edge.

const bounds = { x: 300, y: 200 };

test.describe("pan glide", () => {
  test("a fast release glides on in its direction and slows to a stop", () => {
    const glide = panGlide({ x: 0, y: 0 }, { x: -600, y: 0 }, bounds);

    if (!glide) throw new Error("a fast release should glide");

    const xs = glide.frames.map((frame) => frame.x);
    const steps = xs.slice(1).map((x, index) => (xs[index] ?? 0) - x);

    expect(glide.frames[0]).toEqual({ x: 0, y: 0 });
    expect(glide.duration).toBeGreaterThan(0);
    // Always moving left, each frame a shorter step than the one before.
    expect(steps.every((step) => step >= 0)).toBe(true);
    expect(steps.every((step, index) => index === 0 || step <= (steps[index - 1] ?? 0))).toBe(true);
    // It travels a fair way but stops short of the edge.
    expect(xs.at(-1)).toBeLessThan(-100);
    expect(xs.at(-1)).toBeGreaterThan(-bounds.x);
    expect(glide.frames.every((frame) => frame.y === 0)).toBe(true);
  });

  test("a faster release glides further", () => {
    const slow = panGlide({ x: 0, y: 0 }, { x: 0, y: 300 }, { x: 0, y: 10_000 });
    const fast = panGlide({ x: 0, y: 0 }, { x: 0, y: 900 }, { x: 0, y: 10_000 });

    expect(fast?.frames.at(-1)?.y ?? 0).toBeGreaterThan(slow?.frames.at(-1)?.y ?? 0);
  });

  test("the glide stops at the photo's edge and never passes it", () => {
    const glide = panGlide({ x: 250, y: -150 }, { x: 3000, y: -3000 }, bounds);

    if (!glide) throw new Error("a fast release should glide");

    expect(glide.frames.every((frame) => Math.abs(frame.x) <= bounds.x)).toBe(true);
    expect(glide.frames.every((frame) => Math.abs(frame.y) <= bounds.y)).toBe(true);
    expect(glide.frames.at(-1)).toEqual({ x: bounds.x, y: -bounds.y });
  });

  test("a glide that reaches the edge ends there, not when it would have slowed down", () => {
    const free = panGlide({ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 10_000, y: 0 });
    const edged = panGlide({ x: 0, y: 0 }, { x: 3000, y: 0 }, { x: 50, y: 0 });

    expect(edged?.duration ?? 0).toBeLessThan(free?.duration ?? 0);
  });

  test("a slow release, a release against the edge or a photo with no room does not glide", () => {
    expect(panGlide({ x: 0, y: 0 }, { x: GLIDE_MIN_SPEED / 2, y: 0 }, bounds)).toBeNull();
    expect(panGlide({ x: bounds.x, y: 0 }, { x: 2000, y: 0 }, bounds)).toBeNull();
    expect(panGlide({ x: 0, y: 0 }, { x: 2000, y: 2000 }, { x: 0, y: 0 })).toBeNull();
  });

  test("the release velocity is measured over the last moments of the drag", () => {
    // An early slow stretch, then 200 px to the left in the last 100 ms.
    const samples = [
      { x: 500, y: 0, t: 0 },
      { x: 495, y: 0, t: 300 },
      { x: 395, y: 10, t: 350 },
      { x: 295, y: 20, t: 400 },
    ];

    const velocity = releaseVelocity(samples);

    expect(velocity.x).toBeCloseTo(-2000, 0);
    expect(velocity.y).toBeCloseTo(200, 0);
  });

  test("a finger that stopped before lifting has no release velocity", () => {
    const samples = [
      { x: 400, y: 0, t: 0 },
      { x: 300, y: 0, t: 50 },
      { x: 300, y: 0, t: 250 },
    ];

    expect(releaseVelocity(samples)).toEqual({ x: 0, y: 0 });
    expect(releaseVelocity([])).toEqual({ x: 0, y: 0 });
  });
});
