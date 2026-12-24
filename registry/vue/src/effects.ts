import { inject, onMounted, onUnmounted, provide, shallowRef, watch } from "vue";
import type { InjectionKey } from "vue";

type Cleanup = (() => void) | void | undefined;

type Effect = {
  depth: number;
  order: number;
  deps: () => readonly unknown[];
  run: () => Cleanup;
  /** The deps it last ran with, or null before its first run. */
  last: readonly unknown[] | null;
  cleanup: Cleanup;
};

type Scheduler = { add: (effect: Effect) => () => void; request: () => void; next: () => number };

const SchedulerKey: InjectionKey<Scheduler> = Symbol("ombra-effects");
const DepthKey: InjectionKey<number> = Symbol("ombra-effect-depth");

const changed = (last: readonly unknown[] | null, next: readonly unknown[]) =>
  last === null ||
  last.length !== next.length ||
  next.some((value, at) => !Object.is(value, last[at]));

/**
 * Runs the parts' effects after each render, before the frame paints, as React's layout effects
 * and Svelte's effects run: a part's own before its ancestors', and each component's in the order
 * it declares them. The core's contracts ask for that order (`viewer.ts`), and Vue's post-flush
 * watchers do not keep it: they run in the order they were triggered, an ancestor's first.
 *
 * `OmbraRoot` makes the scheduler, and gets `effect` for its own. Each pass runs once every
 * post-flush watcher of the render has, in the same tick.
 */
export function provideEffects() {
  const effects = new Set<Effect>();
  const pass = shallowRef(0);
  let pending = false;
  let order = 0;

  const drain = () => {
    pending = false;

    const due: { effect: Effect; deps: readonly unknown[] }[] = [];

    for (const effect of effects) {
      const deps = effect.deps();

      if (changed(effect.last, deps)) due.push({ effect, deps });
    }

    due.sort((a, b) => b.effect.depth - a.effect.depth || a.effect.order - b.effect.order);

    for (const { effect, deps } of due) {
      // An earlier effect of this pass can unmount a part.
      if (!effects.has(effect)) continue;

      effect.cleanup?.();
      effect.last = deps;
      effect.cleanup = effect.run();
    }
  };

  // A watcher that a post-flush callback triggers runs after every callback already queued.
  watch(pass, drain, { flush: "post" });

  const scheduler: Scheduler = {
    add: (effect) => {
      effects.add(effect);

      return () => {
        effects.delete(effect);
        effect.cleanup?.();
        effect.cleanup = undefined;
      };
    },
    request: () => {
      if (pending) return;

      pending = true;
      pass.value += 1;
    },
    next: () => (order += 1),
  };

  provide(SchedulerKey, scheduler);
  provide(DepthKey, 0);

  return effectsAt(scheduler, 0);
}

/**
 * Returns `effect(deps, run)` for this component. `run` runs once the component has mounted, and
 * again after any render that changes one of `deps`, compared with `Object.is`, once the effects of
 * the parts inside it have run. What it returns runs before the next run and as it unmounts.
 */
export function useEffects() {
  const scheduler = inject(SchedulerKey, null);

  if (!scheduler) throw new Error("Ombra's parts must be used inside <OmbraRoot>.");

  const depth = inject(DepthKey, 0) + 1;

  provide(DepthKey, depth);

  return effectsAt(scheduler, depth);
}

function effectsAt(scheduler: Scheduler, depth: number) {
  return (deps: () => readonly unknown[], run: () => Cleanup) => {
    const effect: Effect = {
      depth,
      order: scheduler.next(),
      deps,
      run,
      last: null,
      cleanup: undefined,
    };

    let remove: (() => void) | undefined;

    watch(deps, scheduler.request, { flush: "post" });

    onMounted(() => {
      remove = scheduler.add(effect);
      scheduler.request();
    });

    onUnmounted(() => {
      remove?.();
    });
  };
}
