"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  createContext,
  useContext,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import type { ReactNode, RefObject } from "react";

import {
  REQUEST_LAPSE_MS,
  activeFor,
  collectionOf,
  createGalleryRoot,
} from "@useombra/core/gallery-root";
import type {
  GalleryRoot,
  LastSeen,
  MediaSource,
  RootDriver,
  SlideRegistration,
  TriggerRegistration,
  TriggerSource,
  ZoomRegistration,
} from "@useombra/core/gallery-root";
import {
  activeIndex,
  createGalleryState,
  galleryReducer,
  isOpen,
} from "@useombra/core/gallery-state";
import type { GalleryAction, GalleryState, Phase } from "@useombra/core/gallery-state";
import type { OpenIntent } from "@useombra/core/morph-driver";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { RevealResult } from "@useombra/core/reveal-wait";
import type { SlidesHandle, TrackHold } from "@useombra/core/slide-track";
import type { MorphEngine } from "@useombra/core/types";

import { registerPullProperty } from "./register-pull-property";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

registerPullProperty();

/** Why an opening starts. A reversal carries the finger's upward speed into the morph. */
export type OmbraOpenIntent = OpenIntent;

/**
 * Runs the morphs. The root decides whether the viewer opens or closes; the driver moves it,
 * and reports the phases back with `send`. Returns false when it cannot open yet, such as
 * before its trigger has mounted, and the root tries again on its next render.
 */
export type OmbraDriver = RootDriver;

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
export type OmbraTriggerSource = TriggerSource;

export type OmbraTriggerRegistration = TriggerRegistration;

/** A slide's element, registered by `OmbraSlide`. */
export type OmbraSlideRegistration = SlideRegistration;

/** The full-size media a morph lands on, registered by `OmbraMedia`, and its intrinsic size. */
export type OmbraMediaSource = MediaSource;

/** A zoom surface, registered by `OmbraZoom`. Only an item with one can zoom. */
export type OmbraZoomRegistration = ZoomRegistration;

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
export type OmbraSlidesHandle = SlidesHandle;

/** What holds the track still: a zoom gesture, or a zoomed photo. */
export type OmbraTrackHold = TrackHold;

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

export { REQUEST_LAPSE_MS };

/** The trigger that owns the open dialog, found after the triggers' refs attach. */
type OwnerAction = { type: "owner-found"; triggerId: string | null };

function ownerReducer(_: string | null, action: OwnerAction): string | null {
  return action.triggerId;
}

/** The root's controller and the viewer's driver box. */
type RootParts = { root: GalleryRoot; driverRef: RefObject<OmbraDriver | null> };

/** They never change, so nothing dispatches to this reducer. */
function keepRoot(parts: RootParts): RootParts {
  return parts;
}

type LastSeenAction = { type: "item-seen"; seen: LastSeen };

function lastSeenReducer(_: LastSeen, action: LastSeenAction): LastSeen {
  return action.seen;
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

  const controlledActive = activeProp !== undefined;
  const requested = controlledActive ? activeProp : state.activeId;
  const payload = payloadProp !== undefined ? payloadProp : state.payload;
  const collection = collectionOf(itemIds, payload);

  // The collection the requested item was last seen in, so a controlled item that was
  // removed resolves to its neighbour before the parent has picked one.
  // Recorded during render, as React's pattern for information from previous renders does:
  // the render that loses the item must already resolve its neighbour.
  const [seen, sendSeen] = useReducer(lastSeenReducer, null);
  const active = activeFor(requested, state.itemIds, seen);
  const activeId = active.activeId;

  if (active.seen !== seen) sendSeen({ type: "item-seen", seen: active.seen });

  const dialogActionsRef = useRef<Dialog.Root.Actions | null>(null);
  const trackHoldRef = useRef<(() => OmbraTrackHold) | null>(null);
  const zoomControlsRef = useRef<OmbraZoomControls | null>(null);
  const [ownerId, sendOwner] = useReducerWithBailout(ownerReducer, null);

  // Made once, during the first render, so the parts' first effects already register with it.
  // The viewer sets the driver box; the root only hands it on.
  const [{ root, driverRef }] = useReducer(keepRoot, null, () => {
    const driver: RefObject<OmbraDriver | null> = { current: null };

    return {
      driverRef: driver,
      root: createGalleryRoot({
        send,
        driver: () => driver.current,
        owner: (triggerId) => sendOwner({ type: "owner-found", triggerId }),
        warn,
      }),
    };
  });

  useEffect(() => () => root.destroy(), [root]);

  // The latest render's values, for callbacks and effects. An insertion effect runs before
  // every layout effect in the tree, so the viewer's effects never read the previous commit.
  useInsertionEffect(() => {
    root.rendered(
      { phase: state.phase, activeId, payload, requested, activeProp },
      {
        controlledOpen: openProp !== undefined,
        controlledActive,
        controlledPayload: payloadProp !== undefined,
        onOpenChange,
        onActiveIdChange,
        onPayloadChange,
        revealItem: revealProp,
        itemIds,
      },
    );
  });

  // Registered without nodes, the order of `itemIds` holds even when a trigger leaves the
  // page. Keyed by content, so a list rebuilt on every render registers once.
  const itemKey = collection === undefined ? null : JSON.stringify(collection);
  const itemIdsRef = useRef(collection);

  useInsertionEffect(() => {
    itemIdsRef.current = collection;
  });

  useLayoutEffect(() => {
    if (itemKey === null) return;

    const stops = (itemIdsRef.current ?? []).map((itemId) => root.registerItem(itemId));

    return () => {
      for (const stop of stops) stop();
    };
  }, [itemKey, root]);

  useLayoutEffect(() => root.flush());

  // The dialog stays mounted until the driver reports its close landed. This runs after the
  // Base UI root below has seen `open` turn false, which a child's effect would precede.
  useLayoutEffect(() => {
    if (state.phase === "closed") dialogActionsRef.current?.unmount();
  }, [state.phase]);

  // Runs every commit, so a phase that drifted from the prop is put right.
  useLayoutEffect(() =>
    root.committed({
      phase: state.phase,
      itemIds: state.itemIds,
      payload,
      open: openProp,
      defaultOpen,
      activeId,
      activeProp,
    }),
  );

  useLayoutEffect(() => {
    if (!controlledActive || activeProp === null || state.itemIds.length === 0) return;

    if (state.itemIds.includes(activeProp) || seen?.itemId === activeProp) return;

    root.warnOnce(
      `unmatched:${activeProp}`,
      `activeId "${activeProp}" matches no registered item.`,
    );
  }, [state.itemIds, activeProp, controlledActive, seen, root]);

  // The page behind follows the viewer: an active item with no trigger mounted, such as a row a
  // virtualized list left out, asks the consumer to bring it back, so a close finds it in place.
  useLayoutEffect(() => {
    if (state.phase !== "open" || activeId === null || root.triggerFor(activeId)) return;

    root.revealItem(activeId);
  }, [state.phase, activeId, root]);

  // Checked once, against the first items that register.
  const defaultChecked = useRef(false);

  useLayoutEffect(() => {
    if (defaultChecked.current || state.itemIds.length === 0) return;

    defaultChecked.current = true;

    if (controlledActive || defaultActiveId === null) return;

    if (!state.itemIds.includes(defaultActiveId)) {
      root.warnOnce(
        `unmatched:${defaultActiveId}`,
        `defaultActiveId "${defaultActiveId}" matches no registered item.`,
      );
    }
  }, [state.itemIds, controlledActive, defaultActiveId, root]);

  const resolved = useMemo<GalleryState>(
    () =>
      activeId === state.activeId && payload === state.payload
        ? state
        : { ...state, activeId, payload },
    [state, activeId, payload],
  );

  const actions = useMemo<OmbraRootActions>(
    () => ({
      ...root,
      morph,
      morphFallback,
      send,
      zoomControlsRef,
      trackHoldRef,
      driverRef,
      dialogActionsRef,
    }),
    [root, morph, morphFallback, send, driverRef],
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
              root.triggerPressed(details.trigger);

              return;
            }

            // The viewer stays mounted until the driver's close morph lands.
            details.preventUnmountOnClose();

            root.requestClose();
          }}
        >
          {children}
        </Dialog.Root>
      </OmbraStateContext.Provider>
    </OmbraRootContext.Provider>
  );
}

// From Ombra 0.2.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
