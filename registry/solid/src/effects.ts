import { createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";

type Cleanup = (() => void) | void | undefined;

type Pending = { depth: number; order: number; run: () => void };

/** How deep each part sits under `OmbraRoot`. A part's effects run before a shallower part's. */
export const DEPTH = {
  root: 0,
  portal: 1,
  surface: 2,
  slides: 3,
  strip: 3,
  slide: 4,
  thumbnail: 4,
  zoom: 5,
  media: 6,
  video: 7,
} as const;

const sameValues = (last: readonly unknown[], next: readonly unknown[]) =>
  last.length === next.length && next.every((value, at) => Object.is(value, last[at]));

/**
 * Runs the parts' effects after each render, before the frame paints, as React's layout effects
 * and Svelte's effects run: a part's own before its ancestors', and each component's in the order
 * it declares them. The core's contracts ask for that order (`viewer.ts`), and Solid runs a
 * component's effects before those of the components inside it.
 *
 * `OmbraRoot` makes one for its parts. Each pass runs once every effect of the render has, in the
 * same flush, so `flush()` returns with the parts' work done too.
 */
export function createPartEffects() {
  const due = new Set<Pending>();
  const [pass, setPass] = createSignal(0);
  let order = 0;

  createEffect(pass, () => {
    const batch = [...due].sort((a, b) => b.depth - a.depth || a.order - b.order);

    for (const effect of batch) {
      // An earlier effect of this pass can unmount a part.
      if (due.delete(effect)) effect.run();
    }
  });

  /**
   * Runs `run` with the values of `deps` once the component has mounted, and again after a render
   * that changes one of them, compared with `Object.is`. What it returns runs before the next run
   * and as the component unmounts.
   */
  return <const Deps extends readonly unknown[]>(
    depth: number,
    deps: () => Deps,
    run: (values: Deps) => Cleanup,
  ) => {
    const values = createMemo(deps, { equals: sameValues });
    let latest: Deps;
    let cleanup: Cleanup;

    order += 1;

    const pending: Pending = {
      depth,
      order,
      run: () => {
        cleanup?.();
        // The core reads the latest values as it runs, which Solid would warn about.
        cleanup = untrack(() => run(latest));
      },
    };

    createEffect(values, (next) => {
      latest = next;
      due.add(pending);
      // Read after every effect of this render, so they all run in one pass.
      setPass((count) => count + 1);
    });

    onCleanup(() => {
      due.delete(pending);
      cleanup?.();
      cleanup = undefined;
    });
  };
}

export type PartEffects = ReturnType<typeof createPartEffects>;
