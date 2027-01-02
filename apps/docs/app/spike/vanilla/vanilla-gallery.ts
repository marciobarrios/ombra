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
import { loadAhead } from "@useombra/core/load-window";
import type { MorphSettings } from "@useombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@useombra/core/morph-fallback";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { TrackGallery, TrackSettings } from "@useombra/core/slide-track";
import type { MorphEngine } from "@useombra/core/types";
import { createViewer, gestureReducer, initialGestures } from "@useombra/core/viewer";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import { registerPullProperty } from "../../../../../registry/ombra/register-pull-property";
import { createGalleryDialog } from "../../../../../registry/web/src/dialog";
import { create } from "./dom";
import { onChange } from "../../../../../registry/web/src/on-change";
import { openViewer } from "./open-viewer";
import type { OpenViewer, Snapshot } from "./open-viewer";
import type { GalleryRecipe } from "./recipe";
import { createTile } from "./viewer-elements";

registerPullProperty();

export type GalleryMorph = { engine: MorphEngine; slow: boolean; fallback: OmbraMorphFallback };

// How many slides on each side of the active one keep their photo.
const REACH = 3;

/**
 * The gallery in plain DOM, with everything a framework layer brings to the core: it keeps the state
 * the core's reducers change, writes it to the page (`paint`), and calls the core back after each
 * write (`committed`), in the order the React layer's effects run.
 */
export function mountVanillaGallery(
  host: HTMLElement,
  recipe: GalleryRecipe,
  { engine, slow, fallback }: GalleryMorph,
): () => void {
  const { items } = recipe;
  const itemIds = items.map((item) => item.id);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sharp = new Set<string>();
  const chrome: Cell<ChromeVisibility> = { current: "shown" };

  let state = createGalleryState();
  let gestures = initialGestures;
  let open: OpenViewer | null = null;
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
    phase: state.phase,
    ids: state.itemIds,
    index: Math.max(0, activeIndex(state)),
    engine,
    fallback,
    reduced: motion.matches,
    slow,
    spring: false,
  });

  const settings: Cell<MorphSettings> = { current: settingsNow() };

  const trackSettings: Cell<TrackSettings> = {
    current: {
      reduced: motion.matches,
      reach: REACH,
      positions: new Map(itemIds.map((itemId, position) => [itemId, position])),
    },
  };

  const root = createGalleryRoot({
    send: (action) => {
      if (change(galleryReducer(state, action))) queueRender();
    },
    driver: () => viewer.driver,
    // UI SDK gives a modal dialog's triggers no `aria-expanded`, and focus returns to the driver's
    // target, so nothing here needs the trigger that owns the dialog.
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

  const trackGallery: Cell<TrackGallery> = { current: { ...root, state } };

  const dialog = createGalleryDialog({
    id: "ombra-vanilla",
    triggerPressed: root.triggerPressed,
    closeRequested: root.requestClose,
  });

  const snapshot = (): Snapshot => ({
    gallery: state,
    index: settings.current.index,
    engine: motion.matches ? "fade" : sessionMorphEngine(engine, morphFallbackSnapshot(), fallback),
    chrome: chrome.current,
    gestures,
    sharp,
  });

  const paint = () => {
    const { phase, activeId, payload } = state;

    // The core reads these from now on, so they change with the page and not before it.
    settings.current = settingsNow();
    trackSettings.current = { ...trackSettings.current, reduced: motion.matches };
    trackGallery.current = { ...root, state };
    root.rendered(
      { phase, activeId, payload, requested: activeId, activeProp: undefined },
      { controlledOpen: false, controlledActive: false, controlledPayload: false, itemIds },
    );

    if (open) {
      open.paint(snapshot());
    } else if (isOpen(state)) {
      open = openViewer(
        {
          recipe,
          root,
          viewer,
          dialog,
          gallery: trackGallery,
          settings: trackSettings,
          queueRender,
          render,
        },
        snapshot(),
      );
    }
  };

  const photosLoaded = onChange((viewing: boolean, index: number) => {
    if (!viewing || !recipe.decodesAhead) return undefined;

    return loadAhead(
      items,
      index,
      (itemId) => sharp.has(itemId),
      (itemId) => {
        sharp.add(itemId);
        queueRender();
      },
    );
  });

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
    const { phase, epoch, activeId, payload } = state;
    const viewing = isOpen(state);

    open?.committed(snapshot());
    pageZoomGuarded.set(viewing);
    viewer.rendered(activeId);
    morphed.set(phase, epoch);
    photosLoaded.set(viewing, settings.current.index);
    root.flush();

    if (phase === "closed" && open) {
      open.close();
      open = null;
      viewer.driver.returnFocus();
    }

    root.committed({
      phase,
      itemIds: state.itemIds,
      payload,
      open: undefined,
      defaultOpen: false,
      activeId,
      activeProp: undefined,
    });
    viewer.bindGestures();
    inputWatched.set(viewing);
  };

  const masonry = recipe.layout === "masonry";
  const tileClasses = masonry ? masonryClasses(items.map((item) => frameRatio(item.frame))) : [];

  const tiles = items.map((item, index) => ({
    item,
    element: createTile(
      item,
      masonry ? "(min-width: 768px) 33vw, 50vw" : "25vw",
      tileClasses[index] ?? "aspect-square",
    ),
  }));

  const grid = create(
    "div",
    {
      "data-slot": "ombra-gallery-grid",
      class: masonry ? MASONRY_GRID : "grid grid-cols-4 gap-3",
    },
    ...tiles.map((tile) => tile.element),
  );

  const page = create("div", { "data-slot": "ombra-root", class: "text-foreground" }, grid);

  host.append(page);

  const stops = [
    ...itemIds.map((itemId) => root.registerItem(itemId)),
    ...tiles.flatMap(({ item, element }) => [
      root.registerTrigger({ itemId: item.id, element }),
      dialog.trigger(element, item.id),
    ]),
    subscribeMorphFallback(queueRender),
  ];

  motion.addEventListener("change", queueRender);
  render();

  return () => {
    destroyed = true;
    motion.removeEventListener("change", queueRender);

    for (const effect of [inputWatched, photosLoaded, morphed, pageZoomGuarded]) effect.stop();

    viewer.unbindGestures();
    viewer.driver.destroy();
    open?.close();
    open = null;

    for (const stop of stops) stop();

    root.destroy();
    dialog.destroy();
    page.remove();
  };
}
