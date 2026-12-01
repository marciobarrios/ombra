import type { Phase } from "./gallery-state";

export type VideoPlayback = "play" | "pause";

/**
 * Whether a slide's video plays. Only the active slide plays, and only once the viewer has
 * opened: the poster flies during the morph, and a close or a swipe away pauses it.
 */
export function videoPlayback(
  itemId: string,
  activeId: string | null,
  phase: Phase,
): VideoPlayback {
  return phase === "open" && activeId === itemId ? "play" : "pause";
}

/**
 * Whether a refused `play()` should try again muted, by the refusal's `DOMException` name.
 * Browsers refuse sound without a recent press (`NotAllowedError`), and most allow muted
 * playback. A pause before playback began (`AbortError`) or a file that cannot play is not a
 * refusal.
 */
export function retriesMuted(refusal: string, muted: boolean): boolean {
  return !muted && refusal === "NotAllowedError";
}

export type VideoState = { shown: boolean };

export type VideoAction =
  | { type: "playback-started" }
  | { type: "slide-opened" }
  | { type: "playback-refused" };

/**
 * The video stays transparent over its poster until it first plays, so the morph lands on the
 * poster and never on a blank frame. Without autoplay, or when the browser refuses even muted
 * playback, it shows once its slide opens, so its controls can start it. It then stays shown:
 * a paused frame is what the person left.
 */
export function videoReducer(state: VideoState, action: VideoAction): VideoState {
  switch (action.type) {
    case "playback-started":
    case "slide-opened":
    case "playback-refused":
      return state.shown ? state : { shown: true };
  }
}

export const initialVideoState: VideoState = { shown: false };
