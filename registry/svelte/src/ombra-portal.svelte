<!--
@component
Runs the viewer: the morphs, the pull to dismiss, the keyboard and the chrome. It mounts its parts
in the body while the viewer is open. One portal per root.
-->
<script lang="ts">
  import { chromeReducer } from "@useombra/core/chrome-tap";
  import type { ChromeVisibility } from "@useombra/core/chrome-tap";
  import { activeIndex, isOpen } from "@useombra/core/gallery-state";
  import type { Cell } from "@useombra/core/live";
  import type { MorphSettings } from "@useombra/core/morph-driver";
  import {
    morphFallbackSnapshot,
    sessionMorphEngine,
    subscribeMorphFallback,
  } from "@useombra/core/morph-fallback";
  import { createViewer, gestureReducer, initialGestures } from "@useombra/core/viewer";
  import type { GestureAction } from "@useombra/core/viewer";
  import type { Snippet } from "svelte";
  import { flushSync, untrack } from "svelte";
  import { createSubscriber } from "svelte/reactivity";

  import { setOmbraViewer, useOmbraRoot } from "./ombra-context";
  import { portal } from "./portal";

  let { children }: { children?: Snippet } = $props();

  const context = useOmbraRoot();
  const { root } = context;

  let chrome = $state.raw<ChromeVisibility>("shown");
  let gestures = $state.raw(initialGestures);
  let track = $state.raw<HTMLElement | null>(null);

  const watchFallback = createSubscriber(subscribeMorphFallback);

  // The morph asked for, or the cheaper one this session fell back to.
  const engine = $derived.by(() => {
    watchFallback();

    return context.reduced
      ? "fade"
      : sessionMorphEngine(context.morph, morphFallbackSnapshot(), context.morphFallback);
  });

  const viewing = $derived(isOpen(context.gallery));
  const phase = $derived(context.gallery.phase);

  const watchZoom = createSubscriber(root.subscribeZoom);

  // The active slide's zoom surface. It mounts after its slide, and a slide can lose it.
  const surface = $derived.by(() => {
    watchZoom();

    const { activeId } = context.gallery;

    return activeId === null ? null : root.zoomFor(activeId);
  });

  // A morph restarts on it when its phase did not change, such as a reversed close.
  const epoch = $derived(context.gallery.epoch);

  const settingsNow = (): MorphSettings => ({
    phase: context.gallery.phase,
    ids: context.gallery.itemIds,
    index: Math.max(0, activeIndex(context.gallery)),
    engine: context.morph,
    fallback: context.morphFallback,
    reduced: context.reduced,
    slow: context.slow,
    spring: false,
  });

  // A box the core reads, outside Svelte's tracking.
  const settings: Cell<MorphSettings> = { current: untrack(settingsNow) };

  const sendGesture = (action: GestureAction) => {
    gestures = gestureReducer(untrack(() => gestures), action);
  };

  const viewer = createViewer({
    settings,
    parts: { current: root },
    chrome: {
      get current() {
        return untrack(() => chrome);
      },
    },
    sendChrome: (action) => {
      chrome = chromeReducer(untrack(() => chrome), action);
    },
    send: context.send,
    // A view transition captures the page as its update returns.
    commit: (action) => {
      flushSync(() => {
        context.send(action);
      });
    },
    onZoomChange: (above) => {
      sendGesture({ type: above ? "zoom-entered" : "zoom-left" });
    },
    onPullChange: (held) => {
      sendGesture({ type: held ? "pull-started" : "pull-ended" });
    },
  });

  const { driver } = viewer;

  context.viewer.current = viewer;

  setOmbraViewer({
    viewer,
    get attributes() {
      return {
        "data-engine": engine,
        "data-phase": phase,
        "data-chrome": chrome,
        "data-zoomed": gestures.zoomed ? "true" : "false",
        "data-pulling": gestures.pulling ? "true" : "false",
      };
    },
    get zoomable() {
      return surface !== null;
    },
    get zoomed() {
      return gestures.zoomed;
    },
  });

  // What the effects below run for. An effect can change the gallery while others still wait to run,
  // and they would then read it ahead of `settings`. This changes with `settings`, so they run again.
  let rendered = $state.raw(untrack(() => context.gallery));

  $effect.pre(() => {
    settings.current = settingsNow();
    rendered = context.gallery;
  });

  // The effects below run in this order after each render, once the parts' own have run. It is the
  // order `viewer.ts` asks for, so keep it.
  $effect(() => (viewing ? untrack(viewer.guardPageZoom) : undefined));

  $effect(() => {
    const { activeId } = rendered;

    // A zoom ends with the surface it was on.
    void surface;

    untrack(() => {
      viewer.rendered(activeId);
    });
  });

  $effect(() => {
    void epoch;

    const now = phase;

    return untrack(() => driver.run(now));
  });

  let shown = false;

  // The dialog is off the page by now, so the page can take focus again.
  $effect(() => {
    if (shown && !viewing) untrack(driver.returnFocus);

    shown = viewing;
  });

  $effect(() =>
    root.subscribeSlides(() => {
      track = root.slides()?.element ?? null;
    }),
  );

  $effect(() => {
    void [rendered, gestures, track];
    untrack(viewer.bindGestures);
  });

  $effect(() => (viewing ? untrack(driver.watchInput) : undefined));

  $effect(() => () => {
    viewer.unbindGestures();
    driver.destroy();

    // A replacement portal has already set its own.
    if (context.viewer.current === viewer) context.viewer.current = null;
  });
</script>

<!-- The element stays in the body while the viewer is closed. The parts would otherwise mount
before it moved there, and a scroller that moves in the page loses its scroll position. -->
<div hidden>
  <div data-slot="ombra-portal" {@attach portal}>
    {#if viewing}
      {@render children?.()}
    {/if}
  </div>
</div>
