import { startFrameSampler } from "./frame-sampler";
import type { FrameSampler } from "./frame-sampler";
import type { Live } from "./live";
import { reportMorphFallback } from "./morph-fallback";
import type { OmbraMorphFallback } from "./morph-fallback";
import type { FrameSample, MorphEngine, MorphKind } from "./types";

export type SampleSettings = {
  fallback: OmbraMorphFallback;
  /** Called after each open or close with its frame timing. */
  onFrameSample?: ((kind: MorphKind, sample: FrameSample) => void) | undefined;
};

/** Times the frames of each morph, and reports them to the session's fallback. */
export function morphSampler(settings: Live<SampleSettings>) {
  let frames: FrameSampler | null = null;
  let sampledKind: MorphKind = "open";
  // The engine that animates the sampled morph, and when it started, for the fallback.
  let sampledEngine: MorphEngine = "flip";
  let startedAt = 0;
  // Whether the page was hidden at any point of the sample: a hidden page stops drawing.
  let hidden = false;

  const markHidden = () => {
    hidden = true;
  };

  /** Drops the sample without reporting it. */
  function stop(): FrameSample | null {
    const sample = frames?.stop() ?? null;

    frames = null;
    document.removeEventListener("visibilitychange", markHidden);

    return sample;
  }

  function end() {
    const sample = stop();

    if (!sample || sample.frames <= 1) return;

    settings.current.onFrameSample?.(sampledKind, sample);

    // A tab in the background draws nothing, which says nothing about the device.
    if (settings.current.fallback === "auto" && !hidden && !document.hidden) {
      reportMorphFallback({
        type: "morph-ended",
        engine: sampledEngine,
        sample,
        elapsedMs: performance.now() - startedAt,
      });
    }
  }

  return {
    begin(kind: MorphKind, engine: MorphEngine) {
      // A close that cuts an open short still reports the open's frames so far.
      end();
      sampledKind = kind;
      sampledEngine = engine;
      startedAt = performance.now();
      hidden = document.hidden;
      document.addEventListener("visibilitychange", markHidden);
      frames = startFrameSampler();
    },
    /** The morph being sampled turned out to be a fade. */
    faded() {
      sampledEngine = "fade";
    },
    end,
    stop,
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
