import { chromeReducer } from "@useombra/core/chrome-tap";
import type { ChromeVisibility } from "@useombra/core/chrome-tap";
import { activeFor, collectionOf, createGalleryRoot } from "@useombra/core/gallery-root";
import type { LastSeen, RootProps, TriggerRegistration } from "@useombra/core/gallery-root";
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
import {
  createViewer,
  gestureReducer,
  initialGestures,
  navigateTo,
  stepFrom,
} from "@useombra/core/viewer";

import type { Attributes } from "./attributes";
import { createGalleryDialog } from "./dialog";
import { onChange } from "./on-change";

/** What a page asks of `<ombra-root>`, in its attributes, its properties and its events. */
export type GalleryProps = Pick<MorphSettings, "engine" | "fallback" | "slow"> &
  Pick<
    RootProps,
    "itemIds" | "onOpenChange" | "onActiveIdChange" | "onPayloadChange" | "revealItem"
  > & {
    /** Undefined leaves each of these three to the gallery. */
    open: boolean | undefined;
    activeId: string | null | undefined;
    payload: string | null | undefined;
    defaultOpen: boolean;
    defaultActiveId: string | null;
    defaultPayload: string | null;
  };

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
export function createGallery(read: () => GalleryProps, rendered: () => void) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const chrome: Cell<ChromeVisibility> = { current: "shown" };
  const mounted = new Map<Part, MountedPart>();
  // The parts a render writes to. A page can have thousands of triggers, which none does.
  const painted = new Set<MountedPart>();

  // The items a page names with its triggers. It can name them with `itemIds` instead.
  const places = new Map<Element, { itemId: string; leave: (() => void) | null }>();

  // What the page asked for as of the latest render.
  let props = read();
  // The gallery's own state. A controlled item or payload can differ from the one it holds.
  let own = createGalleryState(props.defaultActiveId, props.defaultPayload);
  // What the latest render showed.
  let state = own;
  let requested = own.activeId;
  // The collection the requested item was last seen in, so a controlled item that was removed
  // resolves to its neighbour before the page has picked one.
  let seen: LastSeen = null;
  // A gallery that starts open waits until its parts are on the page.
  let ready = false;
  let defaultChecked = false;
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
    const changed = next !== own;

    own = next;

    return changed;
  };

  const settingsNow = (): MorphSettings => ({
    engine: props.engine,
    fallback: props.fallback,
    slow: props.slow,
    phase: state.phase,
    ids: state.itemIds,
    index: Math.max(0, activeIndex(state)),
    reduced: motion.matches,
    spring: false,
  });

  const settings: Cell<MorphSettings> = { current: settingsNow() };

  const root = createGalleryRoot({
    send: (action) => {
      if (change(galleryReducer(own, action))) queueRender();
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
      if (change(galleryReducer(own, action))) queueRender();
    },
    commit: (action) => {
      if (change(galleryReducer(own, action))) render();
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
      catchUp();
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

  /** Takes what the page asks for now, and settles it with the gallery's own state. */
  const resolve = () => {
    props = read();
    requested = props.activeId === undefined ? own.activeId : props.activeId;

    const payload = props.payload === undefined ? own.payload : props.payload;
    const { activeId, seen: seenNow } = activeFor(requested, own.itemIds, seen);

    seen = seenNow;
    state =
      activeId === own.activeId && payload === own.payload ? own : { ...own, activeId, payload };
  };

  const paint = () => {
    resolve();

    const { phase, activeId, payload } = state;

    // The core reads these from now on, so they change with the page and not before it.
    settings.current = settingsNow();
    root.rendered(
      { phase, activeId, payload, requested, activeProp: props.activeId },
      {
        controlledOpen: props.open !== undefined,
        controlledActive: props.activeId !== undefined,
        controlledPayload: props.payload !== undefined,
        onOpenChange: props.onOpenChange,
        onActiveIdChange: props.onActiveIdChange,
        onPayloadChange: props.onPayloadChange,
        revealItem: props.revealItem,
        itemIds: props.itemIds,
      },
    );

    if (isOpen(state)) showViewer();

    for (const part of painted) part.paint?.();

    rendered();
  };

  // The page's own list names the items when it gives one, and the triggers do when it does not.
  const collected = onChange((itemIds: RootProps["itemIds"], payload: string | null) => {
    const collection = collectionOf(itemIds, payload);

    for (const [element, place] of places) {
      if (collection) {
        place.leave?.();
        place.leave = null;
      } else {
        place.leave ??= root.registerItem(place.itemId, element);
      }
    }

    const stops = (collection ?? []).map((itemId) => root.registerItem(itemId));

    return () => {
      for (const leave of stops) leave();
    };
  });

  const warnUnmatched = (name: string, itemId: string) => {
    root.warnOnce(`unmatched:${itemId}`, `${name} "${itemId}" matches no item.`);
  };

  /** Says when the page asks for an item the gallery does not have. */
  const checkActive = () => {
    const { itemIds } = state;
    const { activeId, defaultActiveId } = props;

    if (!ready || itemIds.length === 0) return;

    if (activeId != null && !itemIds.includes(activeId) && seen?.itemId !== activeId) {
      warnUnmatched("activeId", activeId);
    }

    // Checked once, against the first items.
    if (defaultChecked) return;

    defaultChecked = true;

    if (activeId === undefined && defaultActiveId !== null && !itemIds.includes(defaultActiveId)) {
      warnUnmatched("default-active-id", defaultActiveId);
    }
  };

  // The page behind follows the viewer: an active item with no trigger on the page, such as a row a
  // virtualized list left out, asks the page to bring it back, so a close finds it in place.
  const revealed = onChange((open: boolean, activeId: string | null) => {
    if (open && activeId !== null && !root.triggerFor(activeId)) root.revealItem(activeId);

    return undefined;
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
    const { phase, epoch, activeId, itemIds, payload } = state;
    const viewing = isOpen(state);

    for (const part of painted) part.committed?.();

    pageZoomGuarded.set(viewing);
    viewer.rendered(activeId);
    morphed.set(phase, epoch);
    collected.set(props.itemIds, payload);
    root.flush();

    if (!viewing && viewerParts) {
      hideViewer();
      viewer.driver.returnFocus();
    }

    root.committed({
      phase,
      itemIds,
      payload,
      open: props.open && ready,
      defaultOpen: props.defaultOpen && ready,
      activeId,
      activeProp: props.activeId,
    });
    checkActive();
    revealed.set(phase === "open", activeId);
    viewer.bindGestures();
    inputWatched.set(viewing);
  };

  const unsubscribe = [subscribeMorphFallback(queueRender), root.subscribeZoom(queueRender)];

  // UI SDK checks that each trigger has a name in a task after it mounts, and the opening morph hides
  // the thumbnail that names one. So a gallery that starts open opens in the task after that check.
  let starting: ReturnType<typeof setTimeout> | undefined;

  const start = () => {
    starting = setTimeout(() => {
      ready = true;
      queueRender();
    });
  };

  // In a task of its own: a trigger the parser made before its button mounts on the same event.
  const loaded = () => {
    starting = setTimeout(() => {
      // The items came one by one, so the first took the place of a default that was not there yet.
      root.flush();

      if (own.phase === "closed" && props.defaultActiveId !== null) {
        change(galleryReducer(own, { type: "active-changed", itemId: props.defaultActiveId }));
      }

      start();
    });
  };

  // While the page still loads, its last triggers and its viewer can be missing.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loaded, { once: true });
  } else {
    start();
  }

  const behavior = (): ScrollBehavior => (settings.current.reduced ? "auto" : "smooth");

  /** Lets a request made in the task that changed the page find what changed. */
  const catchUp = () => {
    root.flush();

    if (queued) render();

    // That render can add items of its own, which take another.
    if (queued) render();
  };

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

    /** Whether the active slide has an `<ombra-zoom>`. */
    get zoomable() {
      return state.activeId !== null && root.zoomFor(state.activeId) !== null;
    },

    /** Whether the active photo rests above its fitted size. */
    get zoomed() {
      return gestures.zoomed;
    },

    /** Goes to an item, as the arrow keys do. */
    goTo(itemId: string) {
      navigateTo(viewer.navigation(), itemId, behavior());
    },

    /** Goes one item back or forward. */
    step(by: -1 | 1) {
      stepFrom(viewer.navigation(), by, behavior());
    },

    /** Asks to open on an item, from the gallery `payload` names if it is given. */
    requestOpen(itemId: string, payload?: string) {
      catchUp();
      root.requestOpen(itemId, { reason: "programmatic" }, payload);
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

    /**
     * Registers a trigger. `place` gives its item a place in the gallery's order, unless the page
     * lists the items itself. Returns the stop.
     */
    addTrigger(trigger: TriggerRegistration, place: Element) {
      const { itemId } = trigger;
      const unregister = root.registerTrigger(trigger);

      places.set(place, {
        itemId,
        leave: props.itemIds === undefined ? root.registerItem(itemId, place) : null,
      });

      // An open can wait for its item's trigger, so one that mounts late renders again.
      queueRender();

      return () => {
        unregister();
        places.get(place)?.leave?.();
        places.delete(place);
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
      document.removeEventListener("DOMContentLoaded", loaded);
      clearTimeout(starting);

      for (const unwatch of unsubscribe) unwatch();

      for (const effect of [inputWatched, morphed, pageZoomGuarded, collected]) effect.stop();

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
