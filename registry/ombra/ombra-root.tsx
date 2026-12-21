"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  createContext,
  useCallback,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import type { ReactNode, RefObject } from "react";

import {
  activeIndex,
  createGalleryState,
  duplicateIds,
  galleryReducer,
  isOpen,
  isOpening,
  neighbourAfterRemoval,
  payloadAnswer,
} from "@ombra/core/gallery-state";
import type { GalleryAction, GalleryState, PayloadWait, Phase } from "@ombra/core/gallery-state";
import type { OmbraMorphFallback } from "@ombra/core/morph-fallback";
import type { RevealResult } from "@ombra/core/reveal-wait";
import type { MorphEngine } from "@ombra/core/types";

import { useReducerWithBailout } from "./use-reducer-with-bailout";

/** Why an opening starts. A reversal carries the finger's upward speed into the morph. */
export type OmbraOpenIntent =
  | { reason: "trigger" }
  | { reason: "programmatic" }
  | { reason: "reverse"; speed: number };

/**
 * Runs the morphs. The root decides whether the viewer opens or closes; the driver moves it,
 * and reports the phases back with `send`. Returns false when it cannot open yet, such as
 * before its trigger has mounted, and the root tries again on its next render.
 */
export type OmbraDriver = {
  open: (itemId: string, intent: OmbraOpenIntent) => boolean;
  close: () => void;
};

export type OmbraRootProps = {
  children?: ReactNode;
  /**
   * The collection, in navigation order. The slides mount only with the viewer, so the root
   * learns which items a closed viewer can open on from here. A function builds it from the
   * payload of the trigger pressed, so one root can hold a gallery per message or post.
   */
  itemIds?: readonly string[] | ((payload: string | null) => readonly string[]);
  /**
   * The morph between a trigger and the viewer: `flip` (the default), `vt` or `fade`. A
   * browser without View Transitions runs FLIP for `vt`, and reduced motion always fades.
   */
  morph?: MorphEngine;
  /**
   * `auto` (the default) steps down to a cheaper morph for the rest of the page's session
   * when the browser skips a view transition, or when one of the first two morphs drops
   * frames: `vt` to `flip`, `flip` to `fade`. `off` always runs `morph`.
   */
  morphFallback?: OmbraMorphFallback;
  /** Controlled open state. A closing viewer already counts as closed. */
  open?: boolean;
  defaultOpen?: boolean;
  /**
   * Called when the viewer asks to open or close. A controlled parent may ignore it, or
   * answer later: a request made from a trigger is kept for about a second.
   */
  onOpenChange?: (open: boolean) => void;
  /** Controlled active item. */
  activeId?: string | null;
  defaultActiveId?: string | null;
  /** Called when the viewer asks to show another item. A controlled parent may ignore it. */
  onActiveIdChange?: (itemId: string) => void;
  /**
   * Brings back an item whose trigger is not mounted, such as a row a virtualized list left
   * out: scroll the list to it. Called when the active item changes while the viewer is open,
   * and when it closes. The close then waits a few frames for the trigger to mount and hold
   * still, or for a returned Promise first, and morphs onto it. Return `false` when the item
   * cannot be shown, and the close fades at once. A close that waits too long fades too.
   */
  revealItem?: (itemId: string) => RevealResult;
  /** Controlled payload. Null when no gallery is chosen. */
  payload?: string | null;
  /** The payload before any trigger is pressed, so a deep-linked viewer opens on its gallery. */
  defaultPayload?: string | null;
  /**
   * Called when a trigger with another payload asks to open. The open waits for the payload:
   * a controlled parent that keeps its own refuses it.
   */
  onPayloadChange?: (payload: string) => void;
};

/** A trigger's element, and the media a morph flies from. */
export type OmbraTriggerSource = {
  itemId: string;
  element: HTMLElement;
  media: HTMLElement | null;
};

export type OmbraTriggerRegistration = {
  itemId: string;
  element: HTMLElement;
  /** The key the trigger carries to the viewer, read when it is pressed. */
  payload?: () => string | undefined;
  /** The thumbnail a morph starts from. Defaults to the first image inside the trigger. */
  media?: () => HTMLElement | null;
};

/** A slide's element, registered by `OmbraSlide`. */
export type OmbraSlideRegistration = { itemId: string; element: HTMLElement };

/** The full-size media a morph lands on, registered by `OmbraMedia`, and its intrinsic size. */
export type OmbraMediaSource = {
  itemId: string;
  element: HTMLElement;
  width: number;
  height: number;
};

/** A zoom surface, registered by `OmbraZoom`. Only an item with one can zoom. */
export type OmbraZoomRegistration = {
  itemId: string;
  element: HTMLElement;
  /** The consumer's zoom ceiling. Without it, zoom stops at the media's natural size. */
  maxScale?: number | undefined;
};

/** The viewer's zoom, which the zoom buttons drive. */
export type OmbraZoomControls = {
  zoomIn: () => void;
  zoomOut: () => void;
  /** Returns the active item to its fitted size at once, with no animation. */
  reset: () => void;
  /** Returns the active item to its fitted size, the same way the `0` key does. */
  home: () => void;
  /** Whether the active item rests above its fitted size. */
  zoomed: () => boolean;
};

/** The slide track, registered by `OmbraSlides`. Its slides publish the active item as they scroll. */
export type OmbraSlidesHandle = {
  element: HTMLElement;
  /** False while the track scrolls or snaps. */
  settled: () => boolean;
  /** The item a smooth navigation is heading for, until the track rests or a finger takes it. */
  navigationTarget: () => string | null;
  /** The item whose slide is nearest the track's centre. */
  centred: () => string | null;
  /** Scrolls the track so the item's slide is centred. */
  scrollTo: (itemId: string, behavior: ScrollBehavior) => void;
  /**
   * Goes to an item. A smooth scroll publishes each slide it centres on the way, rather than
   * selecting the destination first.
   */
  navigate: (itemId: string, behavior: ScrollBehavior) => void;
  /** Snaps to the slide nearest the centre and selects it. */
  settle: () => void;
};

/**
 * What holds the track still. A zoom gesture owns its scroll position, so the track neither
 * publishes nor snaps; a zoomed photo only stops the snap back to the active item.
 */
export type OmbraTrackHold = "free" | "gesture" | "zoomed";

export type OmbraRootContextValue = {
  /** The phase and collection. `activeId` here is the resolved one, controlled or not. */
  state: GalleryState;
  /** The morph the viewer runs, before reduced motion has its say. */
  morph: MorphEngine;
  /** Whether the viewer may fall back to a cheaper morph on a device that cannot keep up. */
  morphFallback: OmbraMorphFallback;
  send: (action: GalleryAction) => void;
  /**
   * Asks to open on `itemId`. False when it is not registered, or the driver could not start.
   * A `payload` other than the current one is asked for first, and the open follows it.
   */
  requestOpen: (itemId: string, intent?: OmbraOpenIntent, payload?: string) => boolean;
  requestClose: () => void;
  /** Asks to make `itemId` active. Safe on a hot path: an unchanged ID does nothing. */
  requestActive: (itemId: string) => void;
  /** The active item as of the latest request, before React renders it. */
  latestActiveId: () => string | null;
  /** How long a controlled parent may still answer a request for `itemId`, in ms. 0 when none waits. */
  answerWait: (itemId: string | null) => number;
  /** Registers an item. Its node, when given, places it in navigation order by document position. */
  registerItem: (itemId: string, node?: Element | null) => () => void;
  /** Registers a trigger as its item's morph source and focus target. */
  registerTrigger: (trigger: OmbraTriggerRegistration) => () => void;
  /** The first trigger still on the page for `itemId`, in document order. */
  triggerFor: (itemId: string) => OmbraTriggerSource | null;
  /**
   * Calls the consumer's `revealItem` for `itemId` and returns what it answered: `false`
   * when it threw. Null when the root has no `revealItem`.
   */
  revealItem: (itemId: string) => { result: RevealResult } | null;
  /** Registers a slide's element for its item. */
  registerSlide: (slide: OmbraSlideRegistration) => () => void;
  /** The first slide still on the page for `itemId`, in document order. */
  slideFor: (itemId: string) => HTMLElement | null;
  /** The item a slide element belongs to. */
  slideItem: (element: Element) => string | null;
  /** Registers the media a morph lands on for its item. */
  registerMedia: (media: OmbraMediaSource) => () => void;
  /** The first media still on the page for `itemId`, in document order. */
  mediaFor: (itemId: string) => OmbraMediaSource | null;
  /** Registers a zoom surface for its item. */
  registerZoom: (zoom: OmbraZoomRegistration) => () => void;
  /** The first zoom surface still on the page for `itemId`, in document order. */
  zoomFor: (itemId: string) => HTMLElement | null;
  /** The `maxScale` hint of that zoom surface, if it has one. */
  zoomHintFor: (itemId: string) => number | undefined;
  /** Called when a zoom surface mounts or leaves, or the viewer's zoom changes. */
  subscribeZoom: (listener: () => void) => () => void;
  /** Tells the zoom subscribers that the viewer's zoom changed. */
  notifyZoom: () => void;
  /** Set by the viewer, so the zoom actions can drive it. */
  zoomControlsRef: RefObject<OmbraZoomControls | null>;
  /** Registers the slide track. One track per root. */
  registerSlides: (slides: OmbraSlidesHandle) => () => void;
  /** The mounted slide track. */
  slides: () => OmbraSlidesHandle | null;
  /** Called when the slide track mounts or leaves. */
  subscribeSlides: (listener: () => void) => () => void;
  /** Set by the viewer, so a zoom gesture can hold the track. */
  trackHoldRef: RefObject<(() => OmbraTrackHold) | null>;
  driverRef: RefObject<OmbraDriver | null>;
  /** The Base UI dialog's actions. The root unmounts the dialog once the phase is "closed". */
  dialogActionsRef: RefObject<Dialog.Root.Actions | null>;
};

/** The root's registries and requests. They never change, so reading them renders nothing. */
export type OmbraRootActions = Omit<OmbraRootContextValue, "state">;

// Two contexts, so a part that only registers, such as a trigger in a long feed, does not
// render again on every open, phase and swipe.
const OmbraRootContext = createContext<OmbraRootActions | null>(null);
const OmbraStateContext = createContext<GalleryState | null>(null);

const outsideRoot = "Ombra parts must be rendered inside <OmbraRoot>.";

/** The root's actions, without its state. A part that reads only these renders only with its props. */
export function useOmbraRootActions(): OmbraRootActions {
  const actions = useContext(OmbraRootContext);

  if (!actions) throw new Error(outsideRoot);

  return actions;
}

export function useOmbraRoot(): OmbraRootContextValue {
  const root = useOptionalOmbraRoot();

  if (!root) throw new Error(outsideRoot);

  return root;
}

/** The root around a part, or null for a shell part composed under a plain Base UI dialog. */
export function useOptionalOmbraRoot(): OmbraRootContextValue | null {
  const actions = useContext(OmbraRootContext);
  const state = useContext(OmbraStateContext);

  return useMemo(() => (actions && state ? { ...actions, state } : null), [actions, state]);
}

/**
 * The payload of the trigger that opened the viewer, or the root's `defaultPayload`. The viewer
 * renders that gallery's slides from it. Null when no trigger carried one.
 */
export function useOmbraPayload(): string | null {
  const state = useContext(OmbraStateContext);

  if (!state) throw new Error(outsideRoot);

  return state.payload;
}

export type OmbraState = {
  /** True while the viewer is mounted: opening, open or closing. */
  open: boolean;
  phase: Phase;
  /** The resolved active item, controlled or not. */
  activeId: string | null;
  /** The active item's position in `itemIds`, or -1. */
  index: number;
  itemIds: readonly string[];
};

/** The viewer's state, for captions, titles and announcements a composition renders. */
export function useOmbraState(): OmbraState {
  const { state } = useOmbraRoot();

  return {
    open: isOpen(state),
    phase: state.phase,
    activeId: state.activeId,
    index: activeIndex(state),
    itemIds: state.itemIds,
  };
}

type Registration = { itemId: string; node: Element | null };

type PendingOpen = {
  itemId: string;
  intent: OmbraOpenIntent;
  /** Waits for the root to hold this payload and its collection before it opens. */
  awaitsPayload?: PayloadWait;
  /** Uncontrolled open, controlled active item: opens only if the parent selects `itemId`. */
  awaitsActive: boolean;
  /** The controlled `activeId` when the request was made, to tell a refusal from a wait. */
  activeBefore: string | null | undefined;
};

/**
 * How long a request waits for a controlled parent that answers later, such as one that
 * puts `activeId` in the URL. A parent that never answers has refused once this passes.
 */
export const REQUEST_LAPSE_MS = 1000;

/** Items with a node in document order, then items without one in registration order. */
function documentOrder(registrations: Iterable<Registration>): string[] {
  const all = [...registrations];

  const placed = all
    .filter((registration) => registration.node !== null)
    .sort((a, b) => {
      if (!a.node || !b.node || a.node === b.node) return 0;

      return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });

  return [...placed, ...all.filter((registration) => registration.node === null)].map(
    (registration) => registration.itemId,
  );
}

function resolveActive(itemId: string | null, ids: readonly string[]): string | null {
  return itemId !== null && ids.includes(itemId) ? itemId : (ids[0] ?? null);
}

/** The first registration still on the page for `itemId`, in document order. */
function firstConnected<Part extends { itemId: string; element: HTMLElement }>(
  parts: Iterable<Part>,
  itemId: string,
): Part | null {
  let first: Part | null = null;

  for (const part of parts) {
    if (part.itemId !== itemId || !part.element.isConnected) continue;

    const before =
      first !== null &&
      part.element.compareDocumentPosition(first.element) & Node.DOCUMENT_POSITION_FOLLOWING;

    if (first === null || before) first = part;
  }

  return first;
}

function collectionOf(
  itemIds: OmbraRootProps["itemIds"],
  payload: string | null,
): readonly string[] | undefined {
  return itemIds instanceof Function ? itemIds(payload) : itemIds;
}

function sourceOf(trigger: OmbraTriggerRegistration): OmbraTriggerSource {
  const media = trigger.media?.() ?? trigger.element.querySelector("img");

  return { itemId: trigger.itemId, element: trigger.element, media };
}

/** The trigger that owns the open dialog, found after the triggers' refs attach. */
type OwnerAction = { type: "owner-found"; triggerId: string | null };

function ownerReducer(_: string | null, action: OwnerAction): string | null {
  return action.triggerId;
}

/** The collection the requested item was last seen in. */
type LastSeen = { itemId: string; ids: readonly string[] } | null;

type LastSeenAction = { type: "item-seen"; itemId: string; ids: readonly string[] };

function lastSeenReducer(_: LastSeen, action: LastSeenAction): LastSeen {
  return { itemId: action.itemId, ids: action.ids };
}

// Next.js and Vite replace `process.env.NODE_ENV` at build time. Declared here so a
// project without `@types/node` (a Vite app) still typechecks.
declare const process: { env: { NODE_ENV?: string } };

function warn(message: string) {
  if (process.env.NODE_ENV !== "production") console.warn(`Ombra: ${message}`);
}

/** Coordinates open state, the active item, item registration and the morph lifecycle. Renders no element. */
export function OmbraRoot({
  children,
  itemIds,
  morph = "flip",
  morphFallback = "auto",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  activeId: activeProp,
  defaultActiveId = null,
  onActiveIdChange,
  revealItem: revealProp,
  payload: payloadProp,
  defaultPayload,
  onPayloadChange,
}: OmbraRootProps) {
  const [state, send] = useReducerWithBailout(
    galleryReducer,
    createGalleryState(defaultActiveId, defaultPayload ?? null),
  );

  const controlledOpen = openProp !== undefined;
  const controlledActive = activeProp !== undefined;
  const controlledPayload = payloadProp !== undefined;
  const requested = controlledActive ? activeProp : state.activeId;
  const payload = controlledPayload ? payloadProp : state.payload;
  const collection = collectionOf(itemIds, payload);

  // The collection the requested item was last seen in, so a controlled item that was
  // removed resolves to its neighbour before the parent has picked one.
  // Recorded during render, as React's pattern for information from previous renders does:
  // the render that loses the item must already resolve its neighbour.
  const [seen, sendSeen] = useReducer(lastSeenReducer, null);

  let activeId: string | null;

  if (requested !== null && state.itemIds.includes(requested)) {
    activeId = requested;

    if (seen?.itemId !== requested || seen.ids !== state.itemIds) {
      sendSeen({ type: "item-seen", itemId: requested, ids: state.itemIds });
    }
  } else if (requested !== null && seen !== null && seen.itemId === requested) {
    activeId =
      neighbourAfterRemoval(seen.ids, state.itemIds, requested) ?? state.itemIds[0] ?? null;
  } else {
    activeId = state.itemIds[0] ?? null;
  }

  const registrations = useRef(new Map<symbol, Registration>());
  const idsRef = useRef(state.itemIds);
  const phaseRef = useRef(state.phase);
  const activeRef = useRef(activeId);
  const askedActive = useRef<string | null>(null);
  const askedAt = useRef(0);
  const pendingOpen = useRef<PendingOpen | null>(null);
  const drivenOpen = useRef(false);
  const drivenClose = useRef(false);
  const defaultOpened = useRef(false);
  const emptied = useRef(false);
  const warned = useRef(new Set<string>());
  const flushQueued = useRef(false);
  const driverRef = useRef<OmbraDriver | null>(null);
  const dialogActionsRef = useRef<Dialog.Root.Actions | null>(null);
  const triggers = useRef(new Set<OmbraTriggerRegistration>());

  const props = useRef({
    controlledOpen,
    controlledActive,
    controlledPayload,
    onOpenChange,
    onActiveIdChange,
    onPayloadChange,
    revealProp,
    itemIds,
  });

  const payloadRef = useRef(payload);

  // Unresolved, so an initial or controlled ID still counts before its item registers.
  const requestedRef = useRef(requested);

  // The latest render's values, for callbacks and effects. An insertion effect runs before
  // every layout effect in the tree, so the viewer's effects never read the previous commit.
  useInsertionEffect(() => {
    props.current = {
      controlledOpen,
      controlledActive,
      controlledPayload,
      onOpenChange,
      onActiveIdChange,
      onPayloadChange,
      revealProp,
      itemIds,
    };
    phaseRef.current = state.phase;
    activeRef.current = activeId;
    payloadRef.current = payload;
    requestedRef.current = requested;

    if (activeProp !== undefined && activeProp === askedActive.current) askedActive.current = null;
  });

  const warnOnce = useCallback((key: string, message: string) => {
    if (warned.current.has(key)) return;

    warned.current.add(key);
    warn(message);
  }, []);

  // Without a viewer, the phases still advance so the state stays truthful.
  const driver = useCallback(
    (): OmbraDriver =>
      driverRef.current ?? {
        open: (itemId) => {
          send({ type: "open-requested", itemId, restart: true });
          send({ type: "opened" });

          return true;
        },
        close: () => {
          send({ type: "close-requested" });
          send({ type: "closed" });
        },
      },
    [send],
  );

  const flush = useCallback(() => {
    flushQueued.current = false;

    const ordered = documentOrder(registrations.current.values());

    for (const id of duplicateIds(ordered)) {
      warnOnce(`duplicate:${id}`, `more than one item is registered as "${id}".`);
    }

    const unique = [...new Set(ordered)];

    idsRef.current = unique;
    send({ type: "items-registered", itemIds: unique });
  }, [send, warnOnce]);

  const registerItem = useCallback(
    (itemId: string, node: Element | null = null) => {
      const key = Symbol(itemId);

      const queueFlush = () => {
        // The root's own layout effect flushes after its children's. A part that registers
        // without the root rendering again still lands before the next frame.
        if (flushQueued.current) return;

        flushQueued.current = true;
        queueMicrotask(flush);
      };

      registrations.current.set(key, { itemId, node });
      queueFlush();

      return () => {
        registrations.current.delete(key);
        queueFlush();
      };
    },
    [flush],
  );

  // Registered without nodes, the order of `itemIds` holds even when a trigger leaves the
  // page. Keyed by content, so a list rebuilt on every render registers once.
  const itemKey = collection === undefined ? null : JSON.stringify(collection);
  const itemIdsRef = useRef(collection);

  useInsertionEffect(() => {
    itemIdsRef.current = collection;
  });

  useLayoutEffect(() => {
    if (itemKey === null) return;

    const stops = (itemIdsRef.current ?? []).map((itemId) => registerItem(itemId));

    return () => {
      for (const stop of stops) stop();
    };
  }, [itemKey, registerItem]);

  const triggerFor = useCallback((itemId: string): OmbraTriggerSource | null => {
    const first = firstConnected(triggers.current, itemId);

    return first && sourceOf(first);
  }, []);

  const revealItem = useCallback(
    (itemId: string): { result: RevealResult } | null => {
      const reveal = props.current.revealProp;

      if (!reveal) return null;

      try {
        const result = reveal(itemId);

        // The viewer only waits on it; a rejection is the consumer's to report.
        if (result instanceof Promise) result.catch(() => undefined);

        return { result };
      } catch (error) {
        warnOnce(`reveal:${String(error)}`, `revealItem threw for "${itemId}": ${String(error)}`);

        return { result: false };
      }
    },
    [warnOnce],
  );

  const slideParts = useRef(new Set<OmbraSlideRegistration>());
  const mediaParts = useRef(new Set<OmbraMediaSource>());
  const slidesHandle = useRef<OmbraSlidesHandle | null>(null);
  const slidesListeners = useRef(new Set<() => void>());
  const trackHoldRef = useRef<(() => OmbraTrackHold) | null>(null);
  const zoomParts = useRef(new Set<OmbraZoomRegistration>());
  const zoomListeners = useRef(new Set<() => void>());
  const zoomControlsRef = useRef<OmbraZoomControls | null>(null);

  const registerSlide = useCallback((slide: OmbraSlideRegistration) => {
    slideParts.current.add(slide);

    return () => {
      slideParts.current.delete(slide);
    };
  }, []);

  const slideFor = useCallback(
    (itemId: string) => firstConnected(slideParts.current, itemId)?.element ?? null,
    [],
  );

  const slideItem = useCallback((element: Element) => {
    for (const slide of slideParts.current) {
      if (slide.element === element) return slide.itemId;
    }

    return null;
  }, []);

  const registerMedia = useCallback((media: OmbraMediaSource) => {
    mediaParts.current.add(media);

    return () => {
      mediaParts.current.delete(media);
    };
  }, []);

  const mediaFor = useCallback((itemId: string) => firstConnected(mediaParts.current, itemId), []);

  const notifyZoom = useCallback(() => {
    for (const listener of zoomListeners.current) listener();
  }, []);

  // Every slide of an opening viewer registers its surface at once: tell the listeners once.
  const zoomNotifyQueued = useRef(false);

  const queueZoomNotify = useCallback(() => {
    if (zoomNotifyQueued.current) return;

    zoomNotifyQueued.current = true;
    queueMicrotask(() => {
      zoomNotifyQueued.current = false;
      notifyZoom();
    });
  }, [notifyZoom]);

  const registerZoom = useCallback(
    (zoom: OmbraZoomRegistration) => {
      zoomParts.current.add(zoom);
      queueZoomNotify();

      return () => {
        zoomParts.current.delete(zoom);
        queueZoomNotify();
      };
    },
    [queueZoomNotify],
  );

  const zoomFor = useCallback(
    (itemId: string) => firstConnected(zoomParts.current, itemId)?.element ?? null,
    [],
  );

  const zoomHintFor = useCallback(
    (itemId: string) => firstConnected(zoomParts.current, itemId)?.maxScale,
    [],
  );

  const subscribeZoom = useCallback((listener: () => void) => {
    zoomListeners.current.add(listener);

    return () => {
      zoomListeners.current.delete(listener);
    };
  }, []);

  const notifySlides = useCallback(() => {
    for (const listener of slidesListeners.current) listener();
  }, []);

  const registerSlides = useCallback(
    (handle: OmbraSlidesHandle) => {
      if (slidesHandle.current && slidesHandle.current.element !== handle.element) {
        warn("more than one <OmbraSlides> is mounted in one root; the latest one is used.");
      }

      slidesHandle.current = handle;
      notifySlides();

      return () => {
        if (slidesHandle.current !== handle) return;

        slidesHandle.current = null;
        notifySlides();
      };
    },
    [notifySlides],
  );

  const slides = useCallback(() => slidesHandle.current, []);

  const subscribeSlides = useCallback((listener: () => void) => {
    slidesListeners.current.add(listener);

    return () => {
      slidesListeners.current.delete(listener);
    };
  }, []);

  const [ownerId, sendOwner] = useReducerWithBailout(ownerReducer, null);

  // Base UI marks the current item's trigger as the one that owns the dialog, so its
  // `aria-expanded` and default focus return follow navigation, not the opening press.
  const syncOwner = useCallback(() => {
    const itemId = phaseRef.current === "closed" ? null : activeRef.current;
    const owner = itemId === null ? null : triggerFor(itemId);

    sendOwner({ type: "owner-found", triggerId: owner?.element.id || null });
  }, [triggerFor, sendOwner]);

  const registerTrigger = useCallback(
    (trigger: OmbraTriggerRegistration) => {
      triggers.current.add(trigger);
      // A trigger can mount or leave without the root rendering again.
      queueMicrotask(syncOwner);

      return () => {
        triggers.current.delete(trigger);
        queueMicrotask(syncOwner);
      };
    },
    [syncOwner],
  );

  const askParentForActive = useCallback((itemId: string) => {
    if (askedActive.current === itemId) return;

    askedActive.current = itemId;
    askedAt.current = performance.now();
    props.current.onActiveIdChange?.(itemId);
  }, []);

  const answerWait = useCallback(
    (itemId: string | null) =>
      itemId !== null && itemId === askedActive.current
        ? Math.max(0, askedAt.current + REQUEST_LAPSE_MS - performance.now())
        : 0,
    [],
  );

  const requestActive = useCallback(
    (itemId: string) => {
      if (!idsRef.current.includes(itemId)) return;

      if (itemId === activeRef.current) {
        // Back on the item the parent kept, so the next swipe away may ask again.
        askedActive.current = null;

        return;
      }

      if (props.current.controlledActive) {
        askParentForActive(itemId);

        return;
      }

      activeRef.current = itemId;
      send({ type: "active-changed", itemId });
      props.current.onActiveIdChange?.(itemId);
    },
    [send, askParentForActive],
  );

  /** A request the parent has to answer. A newer request, a close, or silence replaces it. */
  const holdForParent = useCallback((pending: PendingOpen) => {
    pendingOpen.current = pending;

    window.setTimeout(() => {
      if (pendingOpen.current === pending) pendingOpen.current = null;
    }, REQUEST_LAPSE_MS);
  }, []);

  /**
   * The active item the consumer knows of. None when the item it chose left the collection,
   * as after a switch of gallery, so pressing the new gallery's first item still reports it.
   */
  const knownActive = useCallback(() => {
    const chosen = requestedRef.current;

    return chosen !== null && idsRef.current.includes(chosen) ? activeRef.current : null;
  }, []);

  /** Starts the driver, then reports what changed. */
  const startOpen = useCallback(
    (itemId: string, intent: OmbraOpenIntent) => {
      const wasClosed = !isOpening(phaseRef.current);
      const changed = itemId !== knownActive();

      if (!driver().open(itemId, intent)) return false;

      drivenClose.current = false;

      if (!props.current.controlledActive && changed) {
        activeRef.current = itemId;
        props.current.onActiveIdChange?.(itemId);
      }

      if (!props.current.controlledOpen && wasClosed) props.current.onOpenChange?.(true);

      return true;
    },
    [driver, knownActive],
  );

  const requestOpen = useCallback(
    (itemId: string, intent: OmbraOpenIntent = { reason: "trigger" }, payload?: string) => {
      if (payload !== undefined && payload !== payloadRef.current) {
        // The viewer can only open on the payload's collection once the root holds it. The
        // effect below opens it then, or drops the request if a controlled parent refuses.
        if (!collectionOf(props.current.itemIds, payload)?.includes(itemId)) {
          warnOnce(`unmatched:${itemId}`, `the payload's itemIds do not include "${itemId}".`);

          return false;
        }

        holdForParent({
          itemId,
          intent,
          awaitsActive: false,
          activeBefore: requestedRef.current,
          awaitsPayload: { payload, before: payloadRef.current },
        });

        if (!props.current.controlledPayload) send({ type: "payload-changed", payload });

        props.current.onPayloadChange?.(payload);

        return true;
      }

      if (!idsRef.current.includes(itemId)) {
        warnOnce(`unmatched:${itemId}`, `nothing is registered as "${itemId}", so it cannot open.`);

        return false;
      }

      const { controlledOpen: openIsControlled, controlledActive: activeIsControlled } =
        props.current;

      if (activeIsControlled && itemId !== knownActive()) askParentForActive(itemId);

      if (openIsControlled) {
        // The parent decides. The effect below starts the morph once `open` arrives.
        holdForParent({ itemId, intent, awaitsActive: false, activeBefore: requestedRef.current });

        if (!isOpening(phaseRef.current)) props.current.onOpenChange?.(true);

        return true;
      }

      if (activeIsControlled && itemId !== knownActive()) {
        // Refusing the item refuses the open, so the viewer never shows an item the parent declined.
        holdForParent({ itemId, intent, awaitsActive: true, activeBefore: requestedRef.current });

        return true;
      }

      return startOpen(itemId, intent);
    },
    [askParentForActive, holdForParent, knownActive, send, startOpen, warnOnce],
  );

  const requestClose = useCallback(() => {
    if (!isOpening(phaseRef.current)) return;

    pendingOpen.current = null;
    props.current.onOpenChange?.(false);

    if (!props.current.controlledOpen) driver().close();
  }, [driver]);

  useLayoutEffect(() => {
    flush();
    syncOwner();
  });

  // The dialog stays mounted until the driver reports its close landed. This runs after the
  // Base UI root below has seen `open` turn false, which a child's effect would precede.
  useLayoutEffect(() => {
    if (state.phase === "closed") dialogActionsRef.current?.unmount();
  }, [state.phase]);

  // Follows a controlled `open`, a controlled active item an open waits on, the initial
  // `defaultOpen`, and an emptied collection. Runs every commit, so a phase that drifted
  // from the prop, as a View Transition opening can, is put right.
  useLayoutEffect(() => {
    const ids = idsRef.current;
    const waiting = pendingOpen.current?.awaitsPayload;

    if (pendingOpen.current && waiting) {
      const { itemId, intent } = pendingOpen.current;
      // The viewer has rendered the payload's collection once the state holds it.
      const answer = payloadAnswer(waiting, payload, state.itemIds, itemId);

      if (answer !== "waiting") pendingOpen.current = null;

      if (answer === "open") requestOpen(itemId, intent);
    } else if (pendingOpen.current && !ids.includes(pendingOpen.current.itemId)) {
      // A request for an item that has since left the collection is void.
      pendingOpen.current = null;
    }

    const pending = pendingOpen.current;

    // A View Transition close stays "open" until its update callback runs. One close per
    // closing, so a commit in between does not start a second transition.
    if (!isOpening(state.phase)) drivenClose.current = false;

    if (controlledOpen && openProp) {
      if (!drivenOpen.current && ids.length > 0) {
        const itemId =
          pending && !controlledActive ? pending.itemId : resolveActive(requestedRef.current, ids);

        if (itemId && startOpen(itemId, pending?.intent ?? { reason: "programmatic" })) {
          drivenOpen.current = true;
          pendingOpen.current = null;
        }
      }
    } else if (controlledOpen) {
      drivenOpen.current = false;

      if (isOpening(state.phase) && !drivenClose.current) {
        drivenClose.current = true;
        driver().close();
      }
    } else if (pending?.awaitsActive) {
      // Accepted: open on it. Answered with another item: refused. Otherwise still waiting.
      if (knownActive() === pending.itemId) {
        pendingOpen.current = null;
        startOpen(pending.itemId, pending.intent);
      } else if (requestedRef.current !== pending.activeBefore) {
        pendingOpen.current = null;
      }
    }

    const initial = resolveActive(requestedRef.current, ids);

    if (!controlledOpen && defaultOpen && !defaultOpened.current && initial !== null) {
      defaultOpened.current = driver().open(initial, { reason: "programmatic" });
    }

    if (ids.length > 0) {
      emptied.current = false;
    } else if (isOpening(state.phase) && !emptied.current) {
      emptied.current = true;
      requestClose();
    }
  });

  // An active item that left the collection hands over to its neighbour. The consumer
  // only hears about it here, because no request made the change.
  const previousActive = useRef(activeId);
  // The payload the registered collection was built for. Its items register a render after
  // the payload changes, so this tells another gallery from a removal.
  const itemsFor = useRef({ itemIds: state.itemIds, payload });

  useLayoutEffect(() => {
    const previous = previousActive.current;
    const built = itemsFor.current;
    const galleryChanged = built.itemIds !== state.itemIds && built.payload !== payload;

    previousActive.current = activeId;

    if (built.itemIds !== state.itemIds) itemsFor.current = { itemIds: state.itemIds, payload };

    if (previous === null || activeId === null || previous === activeId) return;

    // Another gallery replaced the collection: the press that chose it names the item.
    if (galleryChanged || state.itemIds.includes(previous)) return;

    // The parent picked the replacement itself in the same update.
    if (controlledActive && activeId === activeProp) return;

    if (controlledActive) askParentForActive(activeId);
    else onActiveIdChange?.(activeId);
  }, [
    activeId,
    activeProp,
    state.itemIds,
    payload,
    controlledActive,
    askParentForActive,
    onActiveIdChange,
  ]);

  useLayoutEffect(() => {
    if (!controlledActive || activeProp === null || state.itemIds.length === 0) return;

    if (state.itemIds.includes(activeProp) || seen?.itemId === activeProp) return;

    warnOnce(`unmatched:${activeProp}`, `activeId "${activeProp}" matches no registered item.`);
  }, [state.itemIds, activeProp, controlledActive, seen, warnOnce]);

  // The page behind follows the viewer: an active item with no trigger mounted, such as a row a
  // virtualized list left out, asks the consumer to bring it back, so a close finds it in place.
  useLayoutEffect(() => {
    if (state.phase !== "open" || activeId === null || triggerFor(activeId)) return;

    revealItem(activeId);
  }, [state.phase, activeId, triggerFor, revealItem]);

  // Checked once, against the first items that register.
  const defaultChecked = useRef(false);

  useLayoutEffect(() => {
    if (defaultChecked.current || state.itemIds.length === 0) return;

    defaultChecked.current = true;

    if (controlledActive || defaultActiveId === null) return;

    if (!state.itemIds.includes(defaultActiveId)) {
      warnOnce(
        `unmatched:${defaultActiveId}`,
        `defaultActiveId "${defaultActiveId}" matches no registered item.`,
      );
    }
  }, [state.itemIds, controlledActive, defaultActiveId, warnOnce]);

  const resolved = useMemo<GalleryState>(
    () =>
      activeId === state.activeId && payload === state.payload
        ? state
        : { ...state, activeId, payload },
    [state, activeId, payload],
  );

  const actions = useMemo<OmbraRootActions>(
    () => ({
      morph,
      morphFallback,
      send,
      requestOpen,
      requestClose,
      requestActive,
      latestActiveId: () => activeRef.current,
      answerWait,
      registerItem,
      registerTrigger,
      triggerFor,
      revealItem,
      registerSlide,
      slideFor,
      slideItem,
      registerMedia,
      mediaFor,
      registerZoom,
      zoomFor,
      zoomHintFor,
      subscribeZoom,
      notifyZoom,
      zoomControlsRef,
      registerSlides,
      slides,
      subscribeSlides,
      trackHoldRef,
      driverRef,
      dialogActionsRef,
    }),
    [
      morph,
      morphFallback,
      send,
      requestOpen,
      requestClose,
      requestActive,
      answerWait,
      registerItem,
      registerTrigger,
      triggerFor,
      revealItem,
      registerSlide,
      slideFor,
      slideItem,
      registerMedia,
      mediaFor,
      registerZoom,
      zoomFor,
      zoomHintFor,
      subscribeZoom,
      notifyZoom,
      registerSlides,
      slides,
      subscribeSlides,
    ],
  );

  return (
    <OmbraRootContext.Provider value={actions}>
      <OmbraStateContext.Provider value={resolved}>
        <Dialog.Root
          open={isOpen(state)}
          triggerId={ownerId}
          // The page stays locked until the close lands. Unlocked, a scroll during the
          // flight (momentum the browser no longer lets the viewer cancel) moves the
          // thumbnail away and the photo chases it off screen.
          modal
          actionsRef={dialogActionsRef}
          onOpenChange={(next, details) => {
            if (next) {
              // The root opens the viewer, so Base UI does not open it a second time.
              details.cancel();

              const pressed = [...triggers.current].find(
                (trigger) => trigger.element === details.trigger,
              );

              if (pressed) {
                requestOpen(pressed.itemId, { reason: "trigger" }, pressed.payload?.());
              }

              return;
            }

            // The viewer stays mounted until the driver's close morph lands.
            details.preventUnmountOnClose();

            requestClose();
          }}
        >
          {children}
        </Dialog.Root>
      </OmbraStateContext.Provider>
    </OmbraRootContext.Provider>
  );
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
