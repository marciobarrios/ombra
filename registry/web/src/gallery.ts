import { chromeReducer } from "@useombra/core/chrome-tap";
import type { ChromeVisibility } from "@useombra/core/chrome-tap";
import { createGalleryRoot } from "@useombra/core/gallery-root";
import {
  activeIndex,
  createGalleryState,
  galleryReducer,
  isOpen,
} from "@useombra/core/gallery-state";
import type { GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { MorphSettings } from "@useombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@useombra/core/morph-fallback";
import { createViewer, gestureReducer, initialGestures } from "@useombra/core/viewer";

import type { Attributes } from "./attributes";
import { createGalleryDialog } from "./dialog";
import { onChange } from "./on-change";

/** What `<ombra-root>` reads from its attributes. */
export type GalleryMorph = Pick<MorphSettings, "engine" | "fallback" | "slow">;

/** A part on the page: what a render writes to it, and what follows the render. */
export type MountedPart = { stop: () => void; paint?: () => void; committed?: () => void };

export type Part = {
  /** The parts of an opening viewer mount from the lowest up: a part before the one it sits in. */
  order: number;
  mount: () => MountedPart;
};

/** Puts the viewer's elements in the page, and takes them off it. */
export type ViewerHost = { show: () => void; hide: () => void };

let galleries = 0;

/**
 * What `<ombra-root>` runs for its parts. It keeps the state the core's reducers change, has the
 * parts write it to the page (`paint`), and calls the core back after each write (`committed`), in
 * the order `viewer.ts` asks for. A write is done when `render` returns, so a view transition can
 * capture the page as its update ends.
 */
export function createGallery(morph: () => GalleryMorph, rendered: () => void) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const chrome: Cell<ChromeVisibility> = { current: "shown" };
  const mounted = new Map<Part, MountedPart>();
  // The parts a render writes to. A page can have thousands of triggers, which none does.
  const painted = new Set<MountedPart>();

  let state = createGalleryState();
  let gestures = initialGestures;
  let host: ViewerHost | null = null;
  // The parts of the open viewer, in the order they mounted.
  let viewerParts: readonly Part[] | null = null;
  let arriving: Part[] | null = null;
  let queued = false;
  let committing = false;
  let stale = false;
  let destroyed = false;

  /** Writes the state to the page before it returns. What follows a write may write again. */
  const render = () => {
    if (destroyed) return;

    queued = false;
    paint();
    stale = true;

    if (committing) return;

    committing = true;

    while (stale) {
      stale = false;
      committed();
    }

    committing = false;
  };

  /** Writes the state to the page at the end of this task, once however often it is asked. */
  const queueRender = () => {
    if (queued) return;

    queued = true;
    queueMicrotask(() => {
      if (queued) render();
    });
  };

  const change = (next: GalleryState): boolean => {
    const changed = next !== state;

    state = next;

    return changed;
  };

  const settingsNow = (): MorphSettings => ({
    ...morph(),
    phase: state.phase,
    ids: state.itemIds,
    index: Math.max(0, activeIndex(state)),
    reduced: motion.matches,
    spring: false,
  });

  const settings: Cell<MorphSettings> = { current: settingsNow() };

  const root = createGalleryRoot({
    send: (action) => {
      if (change(galleryReducer(state, action))) queueRender();
    },
    driver: () => viewer.driver,
    // UI SDK gives a modal dialog's triggers no `aria-expanded`, and the core returns focus.
    owner: () => undefined,
    warn: (message) => {
      console.warn(`Ombra: ${message}`);
    },
  });

  const viewer = createViewer({
    settings,
    parts: { current: root },
    chrome,
    sendChrome: (action) => {
      chrome.current = chromeReducer(chrome.current, action);
      queueRender();
    },
    send: (action) => {
      if (change(galleryReducer(state, action))) queueRender();
    },
    commit: (action) => {
      if (change(galleryReducer(state, action))) render();
    },
    onZoomChange: (above) => {
      gestures = gestureReducer(gestures, { type: above ? "zoom-entered" : "zoom-left" });
      queueRender();
    },
    onPullChange: (held) => {
      gestures = gestureReducer(gestures, { type: held ? "pull-started" : "pull-ended" });
      queueRender();
    },
  });

  galleries += 1;

  const dialog = createGalleryDialog({
    id: `ombra-${galleries}`,
    triggerPressed: (trigger) => {
      // A trigger can be pressed in the task that added it, before the queued render.
      root.flush();

      if (queued) render();

      root.triggerPressed(trigger);
    },
    closeRequested: root.requestClose,
  });

  const mount = (part: Part) => {
    const result = part.mount();

    mounted.set(part, result);

    if (!result.paint && !result.committed) return;

    painted.add(result);
    result.paint?.();
  };

  const stop = (part: Part) => {
    const result = mounted.get(part);

    if (!result) return;

    mounted.delete(part);
    painted.delete(result);
    result.stop();
  };

  const showViewer = () => {
    if (!host || viewerParts) return;

    const parts: Part[] = [];

    dialog.setOpen(true);
    arriving = parts;
    host.show();
    arriving = null;
    viewerParts = parts.sort((a, b) => a.order - b.order);

    for (const part of viewerParts) mount(part);
  };

  const hideViewer = () => {
    if (!viewerParts) return;

    dialog.setOpen(false);

    for (const part of viewerParts) stop(part);

    viewerParts = null;
    host?.hide();
  };

  const paint = () => {
    const { phase, activeId, payload, itemIds } = state;

    // The core reads these from now on, so they change with the page and not before it.
    settings.current = settingsNow();
    root.rendered(
      { phase, activeId, payload, requested: activeId, activeProp: undefined },
      { controlledOpen: false, controlledActive: false, controlledPayload: false, itemIds },
    );

    if (isOpen(state)) showViewer();

    for (const part of painted) part.paint?.();

    rendered();
  };

  const pageZoomGuarded = onChange((viewing: boolean) =>
    viewing ? viewer.guardPageZoom() : undefined,
  );

  const morphed = onChange((phase: GalleryState["phase"], _epoch: number) =>
    viewer.driver.run(phase),
  );

  const inputWatched = onChange((viewing: boolean) =>
    viewing ? viewer.driver.watchInput() : undefined,
  );

  const committed = () => {
    const { phase, epoch, activeId, itemIds, payload } = state;
    const viewing = isOpen(state);

    for (const part of painted) part.committed?.();

    pageZoomGuarded.set(viewing);
    viewer.rendered(activeId);
    morphed.set(phase, epoch);
    root.flush();

    if (!viewing && viewerParts) {
      hideViewer();
      viewer.driver.returnFocus();
    }

    root.committed({
      phase,
      itemIds,
      payload,
      open: undefined,
      defaultOpen: false,
      activeId,
      activeProp: undefined,
    });
    viewer.bindGestures();
    inputWatched.set(viewing);
  };

  const unsubscribe = subscribeMorphFallback(queueRender);

  motion.addEventListener("change", queueRender);

  return {
    root,
    viewer,
    dialog,
    render,
    queueRender,

    get state() {
      return state;
    },

    /** The active item's position. */
    get index() {
      return settings.current.index;
    },

    /** Whether the reader asks for reduced motion. */
    get reduced() {
      return settings.current.reduced;
    },

    /** The content's state, as data attributes. */
    attributes(): Attributes {
      const { engine, fallback } = settings.current;

      return {
        "data-engine": motion.matches
          ? "fade"
          : sessionMorphEngine(engine, morphFallbackSnapshot(), fallback),
        "data-phase": state.phase,
        "data-chrome": chrome.current,
        "data-zoomed": gestures.zoomed ? "true" : "false",
        "data-pulling": gestures.pulling ? "true" : "false",
      };
    },

    /** Mounts a part that came to the page. Returns what to call as it leaves. */
    add(part: Part) {
      if (arriving) arriving.push(part);
      else if (!destroyed) mount(part);

      return () => {
        stop(part);
      };
    },

    /** Hands over the place the viewer opens in. One per gallery. */
    setHost(next: ViewerHost) {
      if (host) root.warnOnce("portals", "more than one <ombra-portal> is in one <ombra-root>.");

      host = next;
      queueRender();

      return () => {
        if (host !== next) return;

        hideViewer();
        host = null;
      };
    },

    destroy() {
      destroyed = true;
      motion.removeEventListener("change", queueRender);
      unsubscribe();

      for (const effect of [inputWatched, morphed, pageZoomGuarded]) effect.stop();

      viewer.unbindGestures();
      viewer.driver.destroy();
      hideViewer();

      for (const part of mounted.keys()) stop(part);

      root.destroy();
      dialog.destroy();
    },
  };
}

export type Gallery = ReturnType<typeof createGallery>;
