/**
 * Which part of the viewer owns a gesture: the native scroll-snap track, the zoom
 * surface, or the pull to dismiss. The hooks that run each part ask here before they
 * act, so two of them never move the photo at once (MAR-22).
 *
 * | Mode     | Drag x | Drag y | Pinch | Wheel x | Wheel y | Wheel pinch |
 * | -------- | ------ | ------ | ----- | ------- | ------- | ----------- |
 * | idle     | track  | pull   | zoom  | track   | pull    | zoom        |
 * | flinging | track  | pull   | none  | track   | pull    | none        |
 * | zoomed   | zoom   | zoom   | zoom  | zoom    | zoom    | zoom        |
 * | handoff  | zoom   | zoom   | none  | zoom    | zoom    | none        |
 * | pulling  | pull   | pull   | none  | pull    | pull    | none        |
 * | pinching | zoom   | zoom   | zoom  | zoom    | zoom    | zoom        |
 *
 * - A pinch while the track is still moving waits until it rests on a slide, so the
 *   zoom never starts with two slides on screen. Fingers that lift first leave
 *   nothing behind.
 * - While zoomed, a drag pans the photo. A pan past the photo's edge moves the track
 *   (the hand-off), and the zoom hook still drives it, so the drag cannot change
 *   slide by itself. A second finger during the hand-off is ignored.
 * - A pull keeps every finger until it is released, so a pinch cannot scale a photo
 *   that is being dismissed.
 *
 * `viewerKey` below decides the same way for keys: pan a zoomed photo or navigate.
 *
 * No React import: the gallery variants share it, and the table is unit tested.
 */

export type GestureMode = "idle" | "flinging" | "zoomed" | "handoff" | "pulling" | "pinching";

export type GestureInput = "drag-x" | "drag-y" | "pinch" | "wheel-x" | "wheel-y" | "wheel-pinch";

/** `none` means nothing moves: the input is ignored, or waits for the mode to change. */
export type GestureOwner = "track" | "zoom" | "pull" | "none";

export type GestureSignals = {
  /** A drag or a trackpad swipe has locked to the vertical axis and pulls the viewer. */
  pulling: boolean;
  /** Two fingers are scaling the photo. */
  pinching: boolean;
  /** A zoomed pan has passed the photo's edge and moves the track. */
  handoff: boolean;
  /** The photo rests above its fitted size. */
  zoomed: boolean;
  /** The track rests on a slide: not scrolling, snapping, or held between two slides. */
  rested: boolean;
};

export const GESTURE_TABLE: Readonly<
  Record<GestureMode, Readonly<Record<GestureInput, GestureOwner>>>
> = {
  idle: {
    "drag-x": "track",
    "drag-y": "pull",
    pinch: "zoom",
    "wheel-x": "track",
    "wheel-y": "pull",
    "wheel-pinch": "zoom",
  },
  flinging: {
    "drag-x": "track",
    "drag-y": "pull",
    pinch: "none",
    "wheel-x": "track",
    "wheel-y": "pull",
    "wheel-pinch": "none",
  },
  zoomed: {
    "drag-x": "zoom",
    "drag-y": "zoom",
    pinch: "zoom",
    "wheel-x": "zoom",
    "wheel-y": "zoom",
    "wheel-pinch": "zoom",
  },
  handoff: {
    "drag-x": "zoom",
    "drag-y": "zoom",
    pinch: "none",
    "wheel-x": "zoom",
    "wheel-y": "zoom",
    "wheel-pinch": "none",
  },
  pulling: {
    "drag-x": "pull",
    "drag-y": "pull",
    pinch: "none",
    "wheel-x": "pull",
    "wheel-y": "pull",
    "wheel-pinch": "none",
  },
  pinching: {
    "drag-x": "zoom",
    "drag-y": "zoom",
    pinch: "zoom",
    "wheel-x": "zoom",
    "wheel-y": "zoom",
    "wheel-pinch": "zoom",
  },
};

/**
 * The mode a set of signals puts the viewer in. A gesture that already holds the photo
 * outranks the state underneath it: a pull, then a pinch, then a hand-off. A zoomed
 * photo holds the track still, so it outranks a track that has not come to rest.
 */
export function gestureMode(signals: GestureSignals): GestureMode {
  if (signals.pulling) return "pulling";

  if (signals.pinching) return "pinching";

  if (signals.handoff) return "handoff";

  if (signals.zoomed) return "zoomed";

  if (!signals.rested) return "flinging";

  return "idle";
}

export function gestureOwner(mode: GestureMode, input: GestureInput): GestureOwner {
  return GESTURE_TABLE[mode][input];
}

/**
 * What a key does in the viewer (MAR-225). While the active photo is zoomed, the four
 * arrows pan it, as a drag would, and only `0` (or a button) leads back to the arrows
 * navigating. At its fitted size, ArrowLeft and ArrowRight go to the previous and next
 * item, mirrored right to left, where the next item sits on the left (MAR-32). A pan stays
 * on screen sides. `Home` and `End` navigate either way.
 */
export type ViewerKey =
  | { action: "step"; by: -1 | 1 }
  | { action: "first" }
  | { action: "last" }
  /** Moves the view one step toward the arrow, as a scroll would: `x: 1` shows more of the right side. */
  | { action: "pan"; x: -1 | 0 | 1; y: -1 | 0 | 1 }
  | { action: "zoom-in" }
  | { action: "zoom-out" }
  | { action: "zoom-home" };

/**
 * The viewer's action for a key, given whether the active photo rests above its fitted size
 * and whether the viewer reads right to left.
 */
export function viewerKey(key: string, zoomed: boolean, rtl = false): ViewerKey | null {
  switch (key) {
    case "ArrowLeft":
      return zoomed ? { action: "pan", x: -1, y: 0 } : { action: "step", by: rtl ? 1 : -1 };
    case "ArrowRight":
      return zoomed ? { action: "pan", x: 1, y: 0 } : { action: "step", by: rtl ? -1 : 1 };
    case "ArrowUp":
      return zoomed ? { action: "pan", x: 0, y: -1 } : null;
    case "ArrowDown":
      return zoomed ? { action: "pan", x: 0, y: 1 } : null;
    case "Home":
      return { action: "first" };
    case "End":
      return { action: "last" };
    case "+":
    case "=":
      return { action: "zoom-in" };
    case "-":
    case "_":
      return { action: "zoom-out" };
    case "0":
      return { action: "zoom-home" };
    default:
      return null;
  }
}

/**
 * The axis a viewer key would scroll a panel of the consumer's on, when focus is in one, so
 * the viewer leaves the key to that panel. Null for a key that scrolls nothing.
 */
export function viewerKeyAxis(key: ViewerKey): "x" | "y" | "xy" | null {
  switch (key.action) {
    case "step":
      return "x";
    case "pan":
      return key.x === 0 ? "y" : "x";
    case "first":
    case "last":
      return "xy";
    default:
      return null;
  }
}

// From Ombra 0.1.0, item @ombra/ombra-zoom. Upgrade guide: https://www.useombra.dev/docs/upgrading
