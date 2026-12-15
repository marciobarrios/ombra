import { expect, test } from "@playwright/test";

import {
  GESTURE_TABLE,
  gestureMode,
  gestureOwner,
  viewerKey,
  viewerKeyAxis,
} from "../registry/ombra/gesture-arbitration";
import type {
  GestureInput,
  GestureMode,
  GestureOwner,
  GestureSignals,
} from "../registry/ombra/gesture-arbitration";

// MAR-22: the behaviour table, one row per mode. Each row lists the owner of
// drag x, drag y, pinch, wheel x, wheel y and wheel pinch, in that order.
const inputs: GestureInput[] = ["drag-x", "drag-y", "pinch", "wheel-x", "wheel-y", "wheel-pinch"];

const rows: Record<GestureMode, GestureOwner[]> = {
  idle: ["track", "pull", "zoom", "track", "pull", "zoom"],
  flinging: ["track", "pull", "none", "track", "pull", "none"],
  zoomed: ["zoom", "zoom", "zoom", "zoom", "zoom", "zoom"],
  handoff: ["zoom", "zoom", "none", "zoom", "zoom", "none"],
  pulling: ["pull", "pull", "none", "pull", "pull", "none"],
  pinching: ["zoom", "zoom", "zoom", "zoom", "zoom", "zoom"],
};

const rest: GestureSignals = {
  pulling: false,
  pinching: false,
  handoff: false,
  zoomed: false,
  rested: true,
};

test.describe("gesture arbitration", () => {
  test("the table has exactly these modes and inputs", () => {
    expect(Object.keys(GESTURE_TABLE).sort()).toEqual(Object.keys(rows).sort());

    for (const row of Object.values(GESTURE_TABLE)) {
      expect(Object.keys(row).sort()).toEqual([...inputs].sort());
    }
  });

  const modes: GestureMode[] = ["idle", "flinging", "zoomed", "handoff", "pulling", "pinching"];

  for (const mode of modes) {
    const owners = rows[mode];

    test(`${mode}: ${owners.join(", ")}`, () => {
      expect(inputs.map((input) => gestureOwner(mode, input))).toEqual(owners);
    });
  }

  test("signals pick the mode, and a gesture holding the photo outranks the state under it", () => {
    expect(gestureMode(rest)).toBe("idle");
    expect(gestureMode({ ...rest, rested: false })).toBe("flinging");
    expect(gestureMode({ ...rest, zoomed: true, rested: false })).toBe("zoomed");
    expect(gestureMode({ ...rest, zoomed: true, handoff: true })).toBe("handoff");
    expect(gestureMode({ ...rest, pinching: true, zoomed: true })).toBe("pinching");
    expect(gestureMode({ ...rest, pulling: true, pinching: true })).toBe("pulling");
  });
});

// MAR-225: while zoomed the arrows pan the photo; at the fitted size the side arrows navigate.
test.describe("viewer keys", () => {
  test("the arrows pan a zoomed photo and navigate at its fitted size", () => {
    expect(viewerKey("ArrowLeft", false)).toEqual({ action: "step", by: -1 });
    expect(viewerKey("ArrowRight", false)).toEqual({ action: "step", by: 1 });
    // Right to left, the next item sits on the left (MAR-32).
    expect(viewerKey("ArrowLeft", false, true)).toEqual({ action: "step", by: 1 });
    expect(viewerKey("ArrowRight", false, true)).toEqual({ action: "step", by: -1 });
    expect(viewerKey("ArrowUp", false)).toBeNull();
    expect(viewerKey("ArrowDown", false)).toBeNull();

    expect(viewerKey("ArrowLeft", true)).toEqual({ action: "pan", x: -1, y: 0 });
    expect(viewerKey("ArrowRight", true)).toEqual({ action: "pan", x: 1, y: 0 });
    expect(viewerKey("ArrowRight", true, true)).toEqual({ action: "pan", x: 1, y: 0 });
    expect(viewerKey("ArrowUp", true)).toEqual({ action: "pan", x: 0, y: -1 });
    expect(viewerKey("ArrowDown", true)).toEqual({ action: "pan", x: 0, y: 1 });
  });

  test("Home, End and the zoom keys do the same at any zoom", () => {
    for (const zoomed of [false, true]) {
      expect(viewerKey("Home", zoomed)).toEqual({ action: "first" });
      expect(viewerKey("End", zoomed)).toEqual({ action: "last" });
      expect(viewerKey("+", zoomed)).toEqual({ action: "zoom-in" });
      expect(viewerKey("=", zoomed)).toEqual({ action: "zoom-in" });
      expect(viewerKey("-", zoomed)).toEqual({ action: "zoom-out" });
      expect(viewerKey("_", zoomed)).toEqual({ action: "zoom-out" });
      expect(viewerKey("0", zoomed)).toEqual({ action: "zoom-home" });
      expect(viewerKey("a", zoomed)).toBeNull();
      expect(viewerKey("Escape", zoomed)).toBeNull();
    }
  });

  test("a key leaves a panel of the consumer's alone on the axis it would scroll", () => {
    const axis = (key: string, zoomed: boolean) => {
      const action = viewerKey(key, zoomed);

      return action ? viewerKeyAxis(action) : undefined;
    };

    expect(axis("ArrowLeft", false)).toBe("x");
    expect(axis("ArrowRight", true)).toBe("x");
    expect(axis("ArrowUp", true)).toBe("y");
    expect(axis("ArrowDown", true)).toBe("y");
    expect(axis("Home", false)).toBe("xy");
    expect(axis("End", true)).toBe("xy");
    expect(axis("+", false)).toBeNull();
    expect(axis("0", true)).toBeNull();
  });
});
