import { lazyModule } from "./lazy-module";
import type { Cell, Live } from "./live";

/** What a pull obeys. It reads the latest values on every event. */
export type PullSettings = {
  /** Whether a pull may start. */
  enabled: boolean;
  /** Whether the photo is still flying in. A vertical drag then cuts the opening. */
  opening: boolean;
  reduced: boolean;
  slow: boolean;
  spring: boolean;
  /** The pull let go past a threshold, at this many pixels per second, positive downward. */
  onDismiss: (velocity: number) => void;
};

export type PullOptions = {
  settings: Live<PullSettings>;
  /** Whether the track rests. A diagonal drag does not pull until it does. */
  ready: Live<boolean>;
  /**
   * Set true while a pull holds the photo, synchronously, so the zoom can leave a pinch alone
   * without waiting for a render (see `gesture-arbitration.ts`).
   */
  pulling: Cell<boolean>;
  /** A pull took the photo or let it go. False can repeat: a tap or a swipe ends with it too. */
  onPullChange: (pulling: boolean) => void;
};

/** When the last two wheel events anywhere on the page arrived, pinches aside. */
export type WheelClock = { previous: number; latest: number };

export type PullController = {
  /**
   * Binds the gestures to the track once their module has loaded. Returns the unbind, which
   * also ends a pull in progress. Bind again after a dismissal: the old binding ignores drags.
   */
  attach: (track: HTMLElement) => () => void;
  destroy: () => void;
};

// The gestures ship as their own chunk (MAR-600).
const gestures = lazyModule(() => import("./pull-engine"));

/**
 * Pulls the viewer up or down to dismiss it. `--ombra-pull-live` is signed: positive while the
 * photo is pulled down, negative while it is pushed up.
 *
 * A finger or mouse drags with pointer events. A trackpad swipe arrives as wheel events and
 * drives the same pull, with the content following the fingers the way a scroll does. It
 * dismisses as soon as it crosses the threshold, because its momentum keeps arriving after the
 * fingers lift and would otherwise hold the pull.
 *
 * Create it when the viewer mounts, not when it opens: it loads the gestures while the page is
 * idle, and it hears the wheel events from before the opening.
 */
export function createPull(options: PullOptions): PullController {
  const clock: WheelClock = {
    previous: Number.NEGATIVE_INFINITY,
    latest: Number.NEGATIVE_INFINITY,
  };

  let detach: (() => void) | null = null;

  // Capture on the window runs before the track's own listener, so `previous` is the event
  // before the one the track is handling.
  const tick = (event: WheelEvent) => {
    if (event.ctrlKey) return;

    clock.previous = clock.latest;
    clock.latest = event.timeStamp;
  };

  window.addEventListener("wheel", tick, { capture: true, passive: true });

  const cancelLoad = gestures.loadWhenIdle();

  return {
    attach: (track) => {
      detach?.();

      const unbind = gestures.use(({ attachPull }) => attachPull(track, options, clock));

      detach = unbind;

      return unbind;
    },
    destroy: () => {
      cancelLoad();
      window.removeEventListener("wheel", tick, { capture: true });
      detach?.();
      detach = null;
    },
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
