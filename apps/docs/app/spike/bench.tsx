"use client";

import { useReducer, useRef } from "react";

import { measureIdleInterval, summarizeFrames } from "../../../../registry/core/src/frame-sampler";
import type { FrameSample, MorphEngine, MorphKind } from "../../../../registry/core/src/types";

const ENGINES: readonly MorphEngine[] = ["flip", "vt", "fade"];

// Long enough for focus return, scroll restoration, and the next thumbnail to settle between runs.
const PAUSE_MS = 500;
const STEP_TIMEOUT_MS = 8_000;

/** Samples scored against `displayMs`, the idle refresh interval measured before the engine's runs. */
type Row = Record<MorphKind, FrameSample[]> & { displayMs: number };

type Results = Partial<Record<MorphEngine, Row>>;

type BenchState = { results: Results; status: string };

type BenchAction =
  | { type: "started" }
  | { type: "progressed"; status: string }
  | { type: "row-recorded"; engine: MorphEngine; row: Row }
  | { type: "finished" }
  | { type: "stopped"; message: string };

function benchReducer(state: BenchState, action: BenchAction): BenchState {
  switch (action.type) {
    case "started":
      // The previous status stays until the first engine reports, as the button reads it.
      return { ...state, results: {} };

    case "progressed":
      return { ...state, status: action.status };

    case "row-recorded":
      return { ...state, results: { ...state.results, [action.engine]: action.row } };

    case "finished":
      return { ...state, status: "done" };

    case "stopped":
      return { ...state, status: `stopped: ${action.message}` };
  }
}

export type BenchSampleListener = (kind: MorphKind, sample: FrameSample) => void;

/**
 * Opens and closes the first photo `runs` times per engine with synthetic clicks, so the
 * smoothness check runs on a phone without counting by hand. It measures rendering, not touch.
 */
export function Bench({
  runs,
  setEngine,
  listen,
}: {
  runs: number;
  setEngine: (engine: MorphEngine) => void;
  /** Registers the listener the gallery's `onFrameSample` forwards to; null unregisters. */
  listen: (listener: BenchSampleListener | null) => void;
}) {
  const [{ results, status }, dispatch] = useReducer(benchReducer, { results: {}, status: "idle" });
  const runningRef = useRef(false);

  async function run() {
    if (runningRef.current) return;

    runningRef.current = true;

    // Low Power Mode forces a 30-second auto-lock, shorter than a full run. Not awaited: a
    // permission prompt must not hold up the run, and a refusal leaves the screen to the user.
    const wakeLock = navigator.wakeLock?.request("screen").catch(() => null);

    dispatch({ type: "started" });

    const waiters: { kind: MorphKind; resolve: (sample: FrameSample) => void }[] = [];

    listen((kind, sample) => {
      const index = waiters.findIndex((waiter) => waiter.kind === kind);

      if (index === -1) return;

      const [waiter] = waiters.splice(index, 1);

      waiter.resolve(sample);
    });

    const nextSample = (kind: MorphKind) =>
      withTimeout(
        new Promise<FrameSample>((resolve) => {
          waiters.push({ kind, resolve });
        }),
        `${kind} sample`,
      );

    try {
      for (const engine of ENGINES) {
        setEngine(engine);
        await pause(PAUSE_MS);
        dispatch({ type: "progressed", status: `${engine}: measuring the display` });

        const displayMs = await measureIdleInterval();
        const row: Row = { open: [], close: [], displayMs };
        const rescore = (sample: FrameSample) => summarizeFrames(sample.deltas, displayMs);

        for (let index = 1; index <= runs; index += 1) {
          dispatch({ type: "progressed", status: `${engine} ${index}/${runs}` });

          const trigger = document.querySelector<HTMLElement>("[data-slot=ombra-trigger]");

          if (!trigger) throw new Error("No thumbnail to open.");

          trigger.scrollIntoView({ block: "center" });
          await pause(PAUSE_MS);

          const opened = nextSample("open");

          trigger.click();
          row.open.push(rescore(await opened));
          await pause(PAUSE_MS);

          const closeButton = document.querySelector<HTMLElement>("[data-slot=ombra-close]");

          if (!closeButton) throw new Error("No close button.");

          const closed = nextSample("close");

          closeButton.click();
          row.close.push(rescore(await closed));
          await until(() => !document.querySelector("[data-slot=ombra-viewer]"), "viewer to close");
          await pause(PAUSE_MS);
          dispatch({ type: "row-recorded", engine, row: { ...row } });
        }
      }

      dispatch({ type: "finished" });
    } catch (error) {
      dispatch({
        type: "stopped",
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      listen(null);
      void wakeLock?.then((lock) => lock?.release());
      runningRef.current = false;
    }
  }

  return (
    <section
      data-slot="spike-bench"
      className="mt-8 max-w-full rounded-md bg-black/85 p-3 font-mono text-[11px] leading-4 text-white"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={status !== "idle" && status !== "done" && !status.startsWith("stopped")}
          className="min-h-11 rounded-full bg-white px-4 text-sm text-black disabled:opacity-50"
        >
          Run {runs}× per engine
        </button>
        <span data-slot="spike-bench-status">{status}</span>
      </div>
      <p className="mt-2 text-white/70">
        clean: runs with no dropped frame. mid: runs with no drop between the first and last frame.
        A frame is dropped when it takes 1.5× the display interval, measured idle before each
        engine. The page keeps the screen awake while it runs. Do not touch it.
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-max border-separate border-spacing-x-3">
          <thead className="text-left text-white/70">
            <tr>
              <th className="font-normal">engine</th>
              <th className="font-normal">open clean</th>
              <th className="font-normal">mid</th>
              <th className="font-normal">close clean</th>
              <th className="font-normal">mid</th>
              <th className="font-normal">longest</th>
              <th className="font-normal">median</th>
              <th className="font-normal">display</th>
            </tr>
          </thead>
          <tbody>
            {ENGINES.map((engine) => (
              <BenchRow key={engine} engine={engine} row={results[engine]} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BenchRow({ engine, row }: { engine: MorphEngine; row: Row | undefined }) {
  if (!row) {
    return (
      <tr data-slot="spike-bench-row" data-engine={engine}>
        <td>{engine}</td>
        <td colSpan={7} className="text-white/50">
          –
        </td>
      </tr>
    );
  }

  const all = [...row.open, ...row.close];
  const longest = Math.max(...all.map((sample) => sample.longestMs));
  const interval = median(all.map((sample) => sample.intervalMs));

  return (
    <tr data-slot="spike-bench-row" data-engine={engine}>
      <td>{engine}</td>
      <td>{count(row.open, (sample) => sample.dropped === 0)}</td>
      <td>{count(row.open, (sample) => sample.midDropped === 0)}</td>
      <td>{count(row.close, (sample) => sample.dropped === 0)}</td>
      <td>{count(row.close, (sample) => sample.midDropped === 0)}</td>
      <td>{longest.toFixed(1)} ms</td>
      <td>{interval.toFixed(1)} ms</td>
      <td>{row.displayMs.toFixed(1)} ms</td>
    </tr>
  );
}

function count(samples: readonly FrameSample[], pass: (sample: FrameSample) => boolean): string {
  return `${samples.filter(pass).length}/${samples.length}`;
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) return sorted[middle];

  return (sorted[middle - 1] + sorted[middle]) / 2;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function withTimeout<T>(promise: Promise<T>, what: string): Promise<T> {
  let timer = 0;

  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(
      () => reject(new Error(`timed out waiting for ${what}`)),
      STEP_TIMEOUT_MS,
    );
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    window.clearTimeout(timer);
  }
}

async function until(done: () => boolean, what: string): Promise<void> {
  const deadline = performance.now() + STEP_TIMEOUT_MS;

  while (!done()) {
    if (performance.now() > deadline) throw new Error(`timed out waiting for ${what}`);

    await pause(50);
  }
}
