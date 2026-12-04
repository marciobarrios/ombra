import { expect, test } from "@playwright/test";

import { inSlideWindow } from "../registry/ombra/slide-window";

// MAR-57: only slides near the active one, or near the one the track is centred on, mount.
test.describe("slide window", () => {
  test("mounts slides within reach of the active one", () => {
    expect(inSlideWindow(5, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(2, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(8, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(1, [5, -1], 3)).toBe(false);
    expect(inSlideWindow(9, [5, -1], 3)).toBe(false);
  });

  test("also mounts slides near the centred one when the track scrolls ahead of the active one", () => {
    expect(inSlideWindow(250, [5, 252], 3)).toBe(true);
    expect(inSlideWindow(7, [5, 252], 3)).toBe(true);
    expect(inSlideWindow(100, [5, 252], 3)).toBe(false);
  });

  test("mounts a navigation's destination before the track reaches it", () => {
    expect(inSlideWindow(250, [5, 40, 250], 3)).toBe(true);
    expect(inSlideWindow(150, [5, 40, 250], 3)).toBe(false);
  });

  test("mounts everything with no known anchor or an unknown slide, and nothing extra at reach 0", () => {
    expect(inSlideWindow(120, [-1, -1], 3)).toBe(true);
    expect(inSlideWindow(-1, [5, 5], 3)).toBe(true);
    expect(inSlideWindow(6, [5, 5], 0)).toBe(false);
    expect(inSlideWindow(299, [0, -1], Number.POSITIVE_INFINITY)).toBe(true);
  });
});
