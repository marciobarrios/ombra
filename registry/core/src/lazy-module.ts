/** Where the browser has no idle callback, the load waits this long. */
const IDLE_FALLBACK_MS = 300;

/** A module that ships as its own chunk and loads once, on first use or when the page is idle. */
export type LazyModule<T> = {
  /** The module, or null until it has loaded. */
  loaded: () => T | null;
  load: () => Promise<T>;
  /** Loads the module once the page is idle. Returns the cancel. */
  loadWhenIdle: () => () => void;
  /**
   * Runs `setup` with the module: at once when it has loaded, or when it does. Returns the
   * undo, which also stops a setup still waiting on the load.
   */
  use: (setup: (module: T) => () => void) => () => void;
};

export function lazyModule<T>(importModule: () => Promise<T>): LazyModule<T> {
  let module: T | null = null;
  let loading: Promise<T> | null = null;

  const load = () => {
    if (loading) return loading;

    const started = importModule().then((loaded) => {
      module = loaded;

      return loaded;
    });

    // A failed load is tried again on the next call.
    started.catch(() => {
      if (loading === started) loading = null;
    });

    loading = started;

    return started;
  };

  return {
    loaded: () => module,
    load,
    loadWhenIdle: () => {
      const start = () => void load().catch(() => undefined);

      if (!("requestIdleCallback" in window)) {
        const timer = setTimeout(start, IDLE_FALLBACK_MS);

        return () => clearTimeout(timer);
      }

      const idle = requestIdleCallback(start, { timeout: IDLE_FALLBACK_MS });

      return () => cancelIdleCallback(idle);
    },
    use: (setup) => {
      let undo: (() => void) | null = null;
      let active = true;

      const run = (loaded: T) => {
        if (active) undo = setup(loaded);
      };

      if (module) run(module);
      else void load().then(run, () => undefined);

      return () => {
        active = false;
        undo?.();
        undo = null;
      };
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
