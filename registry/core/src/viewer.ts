import { attachChromeTap } from "./chrome-tap";
import type { ChromeAction, ChromeVisibility } from "./chrome-tap";
import { restsOnSlide } from "./geometry";
import { viewerKey, viewerKeyAxis } from "./gesture-arbitration";
import type { Live } from "./live";
import { createMorphDriver } from "./morph-driver";
import type { MorphDriver, MorphDriverOptions, MorphSettings } from "./morph-driver";
import type { MorphParts } from "./morph-parts";
import { fitToVisualViewport, guardPageZoom } from "./page-zoom-guard";
import { createPull } from "./pull";
import type { PullController, PullSettings } from "./pull";
import type { SlidesHandle, TrackHold } from "./slide-track";
import { createZoom } from "./zoom";
import type { ZoomController, ZoomLimit, ZoomSettings } from "./zoom";

// How far one arrow key moves the view over a zoomed photo, in screen pixels.
const KEY_PAN_PX = 80;

/** What navigation reads and asks for. */
export type NavigationParts = {
  itemIds: readonly string[];
  slides: () => SlidesHandle | null;
  latestActiveId: () => string | null;
  /** Asks to make an item active. A controlled parent can refuse. */
  requestActive: (itemId: string) => void;
  /** Returns the photo to its fitted size at once. A zoomed track cannot scroll. */
  resetZoom: () => void;
};

/**
 * Goes to an item. Resets the zoom first. Without a mounted track, the item becomes active
 * directly.
 */
export function navigateTo(parts: NavigationParts, itemId: string, behavior: ScrollBehavior) {
  const slides = parts.slides();

  if (!slides) {
    parts.requestActive(itemId);

    return;
  }

  if (itemId === parts.latestActiveId() && slides.navigationTarget() === null) return;

  parts.resetZoom();
  slides.navigate(itemId, behavior);
}

/** Goes one item back or forward from a smooth navigation's destination, or the active item. */
export function stepFrom(parts: NavigationParts, by: -1 | 1, behavior: ScrollBehavior) {
  const ids = parts.itemIds;
  const target = parts.slides()?.navigationTarget() ?? null;
  const from = ids.indexOf(target ?? parts.latestActiveId() ?? "");
  const itemId = ids[(from < 0 ? 0 : from) + by];

  if (itemId !== undefined) navigateTo(parts, itemId, behavior);
}

// Widgets that use the arrow keys, Home and End themselves.
const KEY_OWNERS = [
  "input",
  "textarea",
  "select",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]:not([contenteditable=false])",
  ...[
    "textbox",
    "searchbox",
    "combobox",
    "listbox",
    "menu",
    "menubar",
    "slider",
    "spinbutton",
    "radiogroup",
    "tablist",
    "tree",
    "treegrid",
    "grid",
  ].map((role) => `[role=${role}]`),
].join(",");

/** The viewer's own scrollers, which its shortcuts drive. */
const OWN_SCROLLERS = "[data-slot=ombra-track],[data-slot=ombra-thumbnails]";

function scrolls(element: Element, axis: "x" | "y"): boolean {
  const style = getComputedStyle(element);
  const overflow = axis === "x" ? style.overflowX : style.overflowY;

  if (overflow !== "auto" && overflow !== "scroll") return false;

  return axis === "x"
    ? element.scrollWidth > element.clientWidth + 1
    : element.scrollHeight > element.clientHeight + 1;
}

/**
 * Whether the viewer may act on a key that reached `host`, the viewer's element. It leaves alone
 * a key a handler already prevented, browser shortcuts, text entry and other widgets that use the
 * key. A navigation key, given the `scroller` axis it would scroll a panel on, also leaves a panel
 * of the consumer's alone, and Shift with it extends a selection.
 */
function viewerShortcut(
  event: KeyboardEvent,
  host: Element,
  scroller: "x" | "y" | "xy" | null,
): boolean {
  const { defaultPrevented, isComposing, metaKey, ctrlKey, altKey, shiftKey } = event;

  if (defaultPrevented || isComposing || metaKey || ctrlKey || altKey) return false;

  if (scroller !== null && shiftKey) return false;

  const target = event.target;

  if (!(target instanceof Element)) return true;

  if (target.closest(KEY_OWNERS)) return false;

  if (scroller === null) return true;

  for (
    let element: Element | null = target;
    element && element !== host;
    element = element.parentElement
  ) {
    if (element.matches(OWN_SCROLLERS)) return true;

    if (
      (scroller !== "y" && scrolls(element, "x")) ||
      (scroller !== "x" && scrolls(element, "y"))
    ) {
      return false;
    }
  }

  return true;
}

/** Where a framework layer keeps the viewer's parts, by item ID, and how to ask for an item. */
export type ViewerParts = Omit<MorphParts, "slides"> & {
  slides: () => SlidesHandle | null;
  latestActiveId: () => string | null;
  requestActive: (itemId: string) => void;
  /** The consumer's zoom ceiling for an item, if it set one. */
  zoomHintFor: (itemId: string) => number | undefined;
};

/**
 * What a framework layer gives the viewer: the morph driver's options, and where to report the
 * chrome, the zoom and the pull, which it renders.
 */
export type ViewerOptions = Omit<MorphDriverOptions, "parts" | "zoomHome"> & {
  parts: Live<ViewerParts>;
  /** Whether the chrome shows, as the layer last rendered it. */
  chrome: Live<ChromeVisibility>;
  sendChrome: (action: ChromeAction) => void;
  /** The photo rests above its fitted size, or no longer does. The same value can repeat. */
  onZoomChange: (zoomed: boolean) => void;
  /** A pull took the photo or let it go. False can repeat: a tap or a swipe ends with it too. */
  onPullChange: (pulling: boolean) => void;
};

export type GestureState = { zoomed: boolean; pulling: boolean };

export const initialGestures: GestureState = { zoomed: false, pulling: false };

export type GestureAction =
  | { type: "zoom-entered" }
  | { type: "zoom-left" }
  | { type: "pull-started" }
  | { type: "pull-ended" };

/**
 * Whether the photo rests above its fitted size, and whether a pull holds it. Only a crossing of
 * either line changes the state: the same object comes back otherwise.
 */
export function gestureReducer(state: GestureState, action: GestureAction): GestureState {
  const zoomed = action.type === "zoom-entered" || (state.zoomed && action.type !== "zoom-left");

  const pulling = action.type === "pull-started" || (state.pulling && action.type !== "pull-ended");

  return zoomed === state.zoomed && pulling === state.pulling ? state : { zoomed, pulling };
}

export type Viewer = {
  /** The open and close. `run`, `mount` and `destroy` are the layer's to call, as it documents. */
  driver: MorphDriver;
  zoom: Pick<ZoomController, "zoomIn" | "zoomOut" | "reset" | "home" | "panBy">;
  /** Navigation over the current parts, for buttons and the strip. */
  navigation: () => NavigationParts;
  /**
   * Hands over the viewer's element (the dialog's popup) as it mounts, and null as it leaves. It
   * takes the taps that show and hide the chrome, and receives the keyboard shortcuts.
   */
  mountPopup: (node: HTMLElement | null) => void;
  /** Keeps a page zoom from scaling the open viewer. Returns the stop. */
  guardPageZoom: () => () => void;
  /** What holds the track still: a zoom gesture, or a zoomed photo. */
  trackHold: () => TrackHold;
  /** Handles a key that reached `host`, the viewer's element, where the layer listens for it. */
  keydown: (event: KeyboardEvent, host: Element) => void;
  /**
   * Call before the frame paints after each render, before `driver.run`. It resets the zoom when
   * the active item or its zoom surface changed, and shows the chrome again for an opening.
   */
  rendered: (activeId: string | null) => void;
  /**
   * Binds the zoom and the pull to the track as the phase, the zoom and the track allow. Call it
   * after each render. The first call loads the gestures while the page is idle.
   */
  bindGestures: () => void;
  /** Unbinds the gestures and drops them. Call it as the viewer unmounts; it can bind again. */
  unbindGestures: () => void;
};

/**
 * The viewer behind a framework layer's dialog: the open and close morphs (`createMorphDriver`),
 * the zoom, the pull to dismiss, the keyboard and the chrome, wired to one another and to the
 * slide track. Making one touches nothing, so a layer can do it while it renders.
 */
export function createViewer(options: ViewerOptions): Viewer {
  const { settings, parts, chrome, sendChrome, onZoomChange, onPullChange } = options;

  let zoomController: ZoomController | null = null;
  let pullController: PullController | null = null;
  let popup: HTMLElement | null = null;
  let stopChrome: (() => void) | null = null;
  let zoomed = false;
  let seenId: string | null | undefined;
  let seenSurface: HTMLElement | null = null;
  let seenPhase: MorphSettings["phase"] | null = null;
  // What the gestures were last bound with. Null until the first binding.
  let zoomBound: { track: HTMLElement | null; on: boolean } | null = null;
  let pullBound: { track: HTMLElement | null; on: boolean } | null = null;
  let unbindZoom: (() => void) | null = null;
  let unbindPull: (() => void) | null = null;
  // True while `unbindGestures` runs, so a callback it fires cannot bind new gestures.
  let unbinding = false;

  const popupLive: Live<HTMLElement | null> = {
    get current() {
      return popup;
    },
  };

  // Set while a zoom gesture owns the pointer, and while a pull holds the photo.
  const zoomGesture = { current: false };
  const pullGesture = { current: false };

  const activeItem = (): string | undefined => {
    const { ids, index } = settings.current;

    return ids[index];
  };

  const trackLive: Live<HTMLElement | null> = {
    get current() {
      return parts.current.slides()?.element ?? null;
    },
  };

  // The active slide's zoom surface. A slide without one does not zoom.
  const layer: Live<HTMLElement | null> = {
    get current() {
      const itemId = activeItem();

      return itemId === undefined ? null : parts.current.zoomFor(itemId);
    },
  };

  // What limits the active photo's zoom: its media, natural width and the consumer's hint.
  const limit: Live<ZoomLimit | null> = {
    get current() {
      const itemId = activeItem();
      const media = itemId === undefined ? null : parts.current.mediaFor(itemId);

      if (itemId === undefined || !media) return null;

      return { media: media.element, width: media.width, hint: parts.current.zoomHintFor(itemId) };
    },
  };

  // Whether the track rests on the active slide, so a pinch can start on it. A finger that
  // catches a fling holds the track between slides with no scroll events, and the active item
  // lags one render behind the slide the track settled on.
  const rested: Live<boolean> = {
    get current() {
      const slides = parts.current.slides();

      if (!slides) return true;

      return slides.settled() && restsOnSlide(slides.element) && slides.centred() === activeItem();
    },
  };

  // The track reports whether it has come to rest; the pull waits for that.
  const settled: Live<boolean> = {
    get current() {
      return parts.current.slides()?.settled() ?? true;
    },
  };

  const driver = createMorphDriver({
    ...options,
    zoomHome: () => zoomController?.home(),
  });

  // A FLIP or fade opening can be cut by a vertical drag. A view transition opening hands its
  // presses to the dialog, which already dismisses them as an outside press.
  const pullCutsOpening = () => settings.current.phase === "opening" && driver.engine() !== "vt";

  const pullOn = () => (settings.current.phase === "open" || pullCutsOpening()) && !zoomed;

  const zoomSettings: Live<ZoomSettings> = {
    current: {
      get enabled() {
        return settings.current.phase === "open";
      },
      get reduced() {
        return settings.current.reduced;
      },
      get slow() {
        return settings.current.slow;
      },
      get spring() {
        return settings.current.spring;
      },
      onSettled: () => parts.current.slides()?.settle(),
      pinchOut: driver.pinchOut,
    },
  };

  const pullSettings: Live<PullSettings> = {
    current: {
      get enabled() {
        return pullOn();
      },
      get opening() {
        return pullCutsOpening();
      },
      get reduced() {
        return settings.current.reduced;
      },
      get slow() {
        return settings.current.slow;
      },
      get spring() {
        return settings.current.spring;
      },
      onDismiss: driver.dismiss,
    },
  };

  // Made by the first binding or a zoom press before it, and kept until the viewer unmounts: a
  // new one would forget the photo's pose.
  const obtainZoom = (): ZoomController => {
    zoomController ??= createZoom({
      settings: zoomSettings,
      track: trackLive,
      layer,
      gesture: zoomGesture,
      pulling: pullGesture,
      rested,
      limit,
      onZoomChange: (above) => {
        zoomed = above;
        onZoomChange(above);
      },
    });

    return zoomController;
  };

  const zoom: Viewer["zoom"] = {
    zoomIn: () => obtainZoom().zoomIn(),
    zoomOut: () => obtainZoom().zoomOut(),
    reset: () => zoomController?.reset(),
    home: () => zoomController?.home(),
    panBy: (dx, dy) => zoomController?.panBy(dx, dy),
  };

  const navigation = (): NavigationParts => {
    const current = parts.current;

    return {
      itemIds: settings.current.ids,
      slides: current.slides,
      latestActiveId: current.latestActiveId,
      requestActive: current.requestActive,
      resetZoom: zoom.reset,
    };
  };

  const toggleChrome = () => {
    if (settings.current.phase !== "open") return;

    const hiding = chrome.current === "shown";

    sendChrome({ type: "chrome-toggled" });

    // Focus inside a chrome region shows that region, and focus on the page means the next key
    // never reaches the viewer. The dialog is outside the tab order, so it can hold focus while
    // the controls disappear. A tap that focused the track leaves that focus alone: the track is
    // inside the dialog and already receives the shortcuts.
    if (!hiding || !popup) return;

    const active = document.activeElement;
    const inside = active instanceof Node && popup.contains(active);

    const inChrome =
      active instanceof Element && active.closest("[data-slot=ombra-chrome]") !== null;

    if (!inside || inChrome) popup.focus({ preventScroll: true });
  };

  return {
    driver,
    zoom,
    navigation,
    mountPopup: (node) => {
      stopChrome?.();
      stopChrome = null;
      popup = node;

      if (node) {
        fitToVisualViewport(node);
        stopChrome = attachChromeTap(node, toggleChrome, () => settings.current.phase === "open");
      }

      driver.mount("popup", node);
    },
    guardPageZoom: () => guardPageZoom(popupLive),
    trackHold: () => {
      if (zoomGesture.current) return "gesture";

      return zoomed ? "zoomed" : "free";
    },
    keydown: (event, host) => {
      const rtl = getComputedStyle(host).direction === "rtl";
      const key = viewerKey(event.key, zoomed, rtl);

      if (!key || !viewerShortcut(event, host, viewerKeyAxis(key))) return;

      event.preventDefault();

      const { ids, reduced } = settings.current;

      const goTo = (itemId: string | undefined) => {
        if (itemId !== undefined) navigateTo(navigation(), itemId, "auto");
      };

      switch (key.action) {
        case "step":
          stepFrom(navigation(), key.by, reduced ? "auto" : "smooth");
          break;
        case "first":
          goTo(ids[0]);
          break;
        case "last":
          goTo(ids[ids.length - 1]);
          break;
        case "pan":
          zoom.panBy(key.x * KEY_PAN_PX, key.y * KEY_PAN_PX);
          break;
        case "zoom-in":
          zoom.zoomIn();
          break;
        case "zoom-out":
          zoom.zoomOut();
          break;
        case "zoom-home":
          zoom.home();
          break;
      }
    },
    // Each step records what it saw before it calls out: a host that renders synchronously from
    // a callback calls in again, and must find the work done.
    rendered: (activeId) => {
      const { phase } = settings.current;
      // When the active slide's zoom surface leaves or is replaced, a zoom on it would hold the
      // track and the pull with nothing left to zoom out.
      const surface = activeId === null ? null : parts.current.zoomFor(activeId);
      const moved = seenId !== undefined && seenId !== activeId;
      const replaced = seenSurface !== null && seenSurface !== surface;
      const reopened = phase !== seenPhase && (phase === "opening" || phase === "closed");

      seenId = activeId;
      seenSurface = surface;
      seenPhase = phase;

      if (moved || replaced) zoom.reset();

      if (reopened) sendChrome({ type: "chrome-reset" });
    },
    bindGestures: () => {
      if (unbinding) return;

      const track = trackLive.current;
      const zoomOn = settings.current.phase === "open";

      if (zoomBound?.track !== track || zoomBound.on !== zoomOn) {
        const unbind = unbindZoom;
        const bound = { track, on: zoomOn };

        unbindZoom = null;
        zoomBound = bound;
        unbind?.();

        const zoomNow = obtainZoom();

        if (!zoomOn) zoomNow.reset();
        else if (track && zoomBound === bound) unbindZoom = zoomNow.attach(track);
      }

      pullController ??= createPull({
        settings: pullSettings,
        ready: settled,
        pulling: pullGesture,
        onPullChange,
      });

      // A binding that dismissed ignores later drags, so a change of `on` binds again.
      const on = pullOn();

      if (pullBound?.track !== track || pullBound.on !== on) {
        const unbind = unbindPull;
        const bound = { track, on };

        unbindPull = null;
        pullBound = bound;
        unbind?.();

        // Unless a call from inside the unbind has bound it already.
        if (track && pullBound === bound) unbindPull = pullController?.attach(track) ?? null;
      }
    },
    unbindGestures: () => {
      unbinding = true;

      try {
        const unbound = [unbindZoom, unbindPull];
        const zoomLeft = zoomController;
        const pullLeft = pullController;

        unbindZoom = null;
        unbindPull = null;
        zoomBound = null;
        pullBound = null;
        zoomController = null;
        pullController = null;

        for (const unbind of unbound) unbind?.();

        // A zoom dropped mid-zoom would otherwise hold the track and keep the pull off.
        zoomLeft?.reset();
        zoomLeft?.destroy();
        pullLeft?.destroy();

        if (zoomed) {
          zoomed = false;
          onZoomChange(false);
        }
      } finally {
        unbinding = false;
      }
    },
  };
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
