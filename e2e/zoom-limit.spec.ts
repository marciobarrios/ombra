import { expect, test } from "@playwright/test";

import {
  clampZoom,
  closesOnRelease,
  FALLBACK_ZOOM_CEILING,
  PINCH_CLOSE_SCALE,
  resistZoom,
  SHRINK_FLOOR,
  shrinkProgress,
  shrinkZoom,
  unshrinkZoom,
  zoomCeiling,
} from "../registry/ombra/zoom-limit";

// MAR-21: zoom stops at the media's natural size unless the consumer gives a hint.
test.describe("zoom ceiling", () => {
  test("stops where the media shows at its natural width", () => {
    expect(zoomCeiling(1600, 400)).toBe(4);
    expect(zoomCeiling(1600, 1000)).toBe(1.6);
  });

  test("never drops below 1, so media already at natural size does not zoom", () => {
    expect(zoomCeiling(800, 1200)).toBe(1);
  });

  test("a hint replaces the natural limit, and still never drops below 1", () => {
    expect(zoomCeiling(800, 1200, 3)).toBe(3);
    expect(zoomCeiling(1600, 400, 2)).toBe(2);
    expect(zoomCeiling(1600, 400, 0.5)).toBe(1);
  });

  test("falls back when a width is unknown or the hint is not a scale", () => {
    expect(zoomCeiling(0, 400)).toBe(FALLBACK_ZOOM_CEILING);
    expect(zoomCeiling(1600, 0)).toBe(FALLBACK_ZOOM_CEILING);
    expect(zoomCeiling(1600, 800, Number.NaN)).toBe(2);
    expect(zoomCeiling(1600, 800, 0)).toBe(2);
  });

  test("clamps a resting scale and resists a pinch past either limit", () => {
    expect(clampZoom(0.5, 2)).toBe(1);
    expect(clampZoom(3, 2)).toBe(2);
    expect(clampZoom(1.5, 2)).toBe(1.5);
    expect(resistZoom(1.5, 2)).toBe(1.5);
    expect(resistZoom(3, 2)).toBeCloseTo(2.28);
  });
});

// MAR-597: a pinch below fit shrinks the photo against resistance, and closes past a threshold.
test.describe("pinch below fit", () => {
  test("follows half the fingers' change below fit and stops at the floor", () => {
    expect(shrinkZoom(1.5)).toBe(1.5);
    expect(shrinkZoom(1)).toBe(1);
    expect(shrinkZoom(0.8)).toBeCloseTo(0.9);
    expect(shrinkZoom(0.4)).toBeCloseTo(0.7);
    expect(shrinkZoom(0)).toBe(SHRINK_FLOOR);
    expect(shrinkZoom(-1)).toBe(SHRINK_FLOOR);
  });

  test("finds the fingers' scale behind a shrunk photo, so a caught photo does not jump", () => {
    expect(unshrinkZoom(1.5)).toBe(1.5);
    expect(unshrinkZoom(shrinkZoom(0.8))).toBeCloseTo(0.8);
    expect(unshrinkZoom(shrinkZoom(0.3))).toBeCloseTo(0.3);
    expect(unshrinkZoom(SHRINK_FLOOR)).toBe(0);
  });

  test("reports progress from fit to the floor, for the backdrop", () => {
    expect(shrinkProgress(1.2)).toBe(0);
    expect(shrinkProgress(1)).toBe(0);
    expect(shrinkProgress(0.75)).toBeCloseTo(0.5);
    expect(shrinkProgress(SHRINK_FLOOR)).toBe(1);
    expect(shrinkProgress(Number.NaN)).toBe(0);
  });

  test("closes only below the threshold", () => {
    expect(PINCH_CLOSE_SCALE).toBeGreaterThan(SHRINK_FLOOR);
    expect(closesOnRelease(1)).toBe(false);
    expect(closesOnRelease(0.9)).toBe(false);
    expect(closesOnRelease(PINCH_CLOSE_SCALE)).toBe(false);
    expect(closesOnRelease(0.84)).toBe(true);
    // The fingers have to come about a third closer than they started.
    expect(closesOnRelease(shrinkZoom(0.72))).toBe(false);
    expect(closesOnRelease(shrinkZoom(0.68))).toBe(true);
  });
});
