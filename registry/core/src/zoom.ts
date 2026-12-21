import { lazyModule } from "./lazy-module";
import type { Cell, Live } from "./live";
import type { ZoomEngine } from "./zoom-engine";

/**
 * What limits the active photo's zoom: the media it scales, the file's natural width, and the
 * consumer's `maxScale` hint, if any.
 */
export type ZoomLimit = { media: HTMLElement; width: number; hint?: number | undefined };

/**
 * A pinch that shrinks the photo below its fitted size. Without it, the photo still shrinks
 * against resistance and springs back when the fingers lift.
 */
export type PinchOut = {
  /** The photo shrank or grew below fit: 0 at its fitted size, 1 at the smallest it goes. */
  move: (progress: number) => void;
  /** The fingers lifted past the close threshold. The photo stays where they left it. */
  close: () => void;
  /** The fingers lifted short of the threshold, and the photo springs back over `duration` ms. */
  back: (duration: number) => void;
};

/** What the zoom obeys. It reads the latest values on every event. */
export type ZoomSettings = {
  enabled: boolean;
  reduced: boolean;
  slow: boolean;
  spring: boolean;
  /** A pan that moved the track has settled on a slide. */
  onSettled: () => void;
  pinchOut: PinchOut | undefined;
};

export type ZoomOptions = {
  settings: Live<ZoomSettings>;
  track: Live<HTMLElement | null>;
  /** The element that scales. */
  layer: Live<HTMLElement | null>;
  /** Set true while a zoom gesture owns the pointer. */
  gesture: Cell<boolean>;
  /** Whether a pull holds the photo. A pinch then waits. */
  pulling: Live<boolean>;
  /** Whether the track rests on a slide. A pinch waits until it does. */
  rested: Live<boolean>;
  limit: Live<ZoomLimit | null>;
  /** The photo rests above its fitted size, or no longer does. The same value can repeat. */
  onZoomChange: (zoomed: boolean) => void;
};

export type ZoomController = {
  /** Binds the gestures to the track once their module has loaded, and returns the unbind. */
  attach: (track: HTMLElement) => () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Returns to the fitted size at once. */
  reset: () => void;
  /** Returns to the fitted size with the zoom animation. */
  home: () => void;
  panBy: (dx: number, dy: number) => void;
  destroy: () => void;
};

type ZoomModule = typeof import("./zoom-engine");

// The gestures ship as their own chunk (MAR-600).
const gestures = lazyModule(() => import("./zoom-engine"));

/**
 * Pinch, double-tap, wheel and button zoom of the active photo. Create it when the viewer
 * mounts: it loads the gestures while the page is idle, so a pinch as the first action finds
 * them bound.
 */
export function createZoom(options: ZoomOptions): ZoomController {
  let engine: ZoomEngine | null = null;
  let detach: (() => void) | null = null;
  // Counts resets. A zoom press that waits on the load runs only if no reset came after it.
  let resets = 0;

  const engineFrom = (loaded: ZoomModule): ZoomEngine => {
    engine ??= loaded.createZoomEngine(options);

    return engine;
  };

  /**
   * Runs a zoom action now, or once the engine has loaded, unless a reset, a return home or a
   * destroy came first: a press from before a close or a slide change must not zoom the next one.
   */
  const withEngine = (action: (engine: ZoomEngine) => void) => {
    const loaded = gestures.loaded();

    if (loaded) {
      action(engineFrom(loaded));

      return;
    }

    const pressed = resets;

    void gestures.load().then(
      (late) => {
        if (resets === pressed) action(engineFrom(late));
      },
      () => undefined,
    );
  };

  const cancelLoad = gestures.loadWhenIdle();

  return {
    attach: (track) => {
      detach?.();

      const unbind = gestures.use((loaded) => engineFrom(loaded).attach(track));

      detach = unbind;

      return unbind;
    },
    zoomIn: () => withEngine((ready) => ready.zoomIn()),
    zoomOut: () => withEngine((ready) => ready.zoomOut()),
    // Before any engine exists the photo sits at its fitted size, so there is nothing to undo
    // beyond a zoom press still waiting on the load.
    reset: () => {
      resets += 1;
      engine?.reset();
    },
    home: () => {
      resets += 1;
      engine?.home();
    },
    panBy: (dx, dy) => engine?.panBy(dx, dy),
    destroy: () => {
      resets += 1;
      cancelLoad();
      detach?.();
      detach = null;
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
