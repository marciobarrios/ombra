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

/**
 * A video's length as a clock reads it: `0:07`, `12:30`, `1:02:03`. Seconds round to the
 * nearest whole one. Anything that is not a finite length of zero or more gives null, so a
 * tile shows no duration rather than a wrong one.
 */
export function formatDuration(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds < 0) return null;

  const total = Math.round(seconds);

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");

  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;

  return `${minutes}:${rest}`;
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
