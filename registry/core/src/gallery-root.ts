import { duplicateIds, isOpening, neighbourAfterRemoval, payloadAnswer } from "./gallery-state";
import type { GalleryAction, PayloadWait, Phase } from "./gallery-state";
import type { Cell } from "./live";
import type { OpenIntent } from "./morph-driver";
import type { RevealResult } from "./reveal-wait";
import type { SlidesHandle } from "./slide-track";

/**
 * Runs the morphs. The root decides whether the viewer opens or closes; the driver moves it,
 * and reports the phases back with `send`. Returns false when it cannot open yet, such as
 * before its trigger has mounted, and the root tries again on its next render.
 */
export type RootDriver = {
  open: (itemId: string, intent: OpenIntent) => boolean;
  close: () => void;
};

/** The collection, or a function that builds it from a trigger's payload. */
export type RootItemIds = readonly string[] | ((payload: string | null) => readonly string[]);

/** A trigger's element, and the media a morph flies from. */
export type TriggerSource = { itemId: string; element: HTMLElement; media: HTMLElement | null };

export type TriggerRegistration = {
  itemId: string;
  element: HTMLElement;
  /** The key the trigger carries to the viewer, read when it is pressed. */
  payload?: () => string | undefined;
  /** The thumbnail a morph starts from. Defaults to the first image inside the trigger. */
  media?: () => HTMLElement | null;
};

/** A slide's element, registered by the viewer's slides. */
export type SlideRegistration = { itemId: string; element: HTMLElement };

/** The full-size media a morph lands on, and its intrinsic size. */
export type MediaSource = { itemId: string; element: HTMLElement; width: number; height: number };

/** A zoom surface. Only an item with one can zoom. */
export type ZoomRegistration = {
  itemId: string;
  element: HTMLElement;
  /** The consumer's zoom ceiling. Without it, zoom stops at the media's natural size. */
  maxScale?: number | undefined;
};

/** What the consumer passed, as of the latest render. */
export type RootProps = {
  controlledOpen: boolean;
  controlledActive: boolean;
  controlledPayload: boolean;
  onOpenChange?: ((open: boolean) => void) | undefined;
  onActiveIdChange?: ((itemId: string) => void) | undefined;
  onPayloadChange?: ((payload: string) => void) | undefined;
  revealItem?: ((itemId: string) => RevealResult) | undefined;
  itemIds?: RootItemIds | undefined;
};

/** What the latest render resolved. */
export type RootRender = {
  phase: Phase;
  /** The resolved active item. */
  activeId: string | null;
  payload: string | null;
  /** The active item asked for, controlled or not, before it is resolved against the items. */
  requested: string | null;
  /** The controlled `activeId`, or undefined. */
  activeProp: string | null | undefined;
};

/** A render's committed state, for `committed`. */
export type RootCommit = {
  phase: Phase;
  /** The items the state holds. */
  itemIds: readonly string[];
  payload: string | null;
  /** The controlled `open`, or undefined. */
  open: boolean | undefined;
  defaultOpen: boolean;
  activeId: string | null;
  activeProp: string | null | undefined;
};

export type GalleryRootOptions = {
  /** Changes the gallery state. */
  send: (action: GalleryAction) => void;
  /** The viewer's driver, when one is mounted. */
  driver: () => RootDriver | null;
  /** Told the ID of the trigger that owns the open dialog, or null. */
  owner: (triggerId: string | null) => void;
  warn: (message: string) => void;
};

/**
 * How long a request waits for a controlled parent that answers later, such as one that
 * puts `activeId` in the URL. A parent that never answers has refused once this passes.
 */
export const REQUEST_LAPSE_MS = 1000;

type Registration = { itemId: string; node: Element | null };

type PendingOpen = {
  itemId: string;
  intent: OpenIntent;
  /** Waits for the root to hold this payload and its collection before it opens. */
  awaitsPayload?: PayloadWait;
  /** Uncontrolled open, controlled active item: opens only if the parent selects `itemId`. */
  awaitsActive: boolean;
  /** The controlled `activeId` when the request was made, to tell a refusal from a wait. */
  activeBefore: string | null;
};

// `Node.DOCUMENT_POSITION_FOLLOWING`, which a host without a DOM global lacks.
const FOLLOWING = 4;

/** Items with a node in document order, then items without one in registration order. */
export function documentOrder(registrations: Iterable<Registration>): string[] {
  const all = [...registrations];

  const placed = all
    .filter((registration) => registration.node !== null)
    .sort((a, b) => {
      if (!a.node || !b.node || a.node === b.node) return 0;

      return a.node.compareDocumentPosition(b.node) & FOLLOWING ? -1 : 1;
    });

  return [...placed, ...all.filter((registration) => registration.node === null)].map(
    (registration) => registration.itemId,
  );
}

/** The first registration still on the page for `itemId`, in document order. */
export function firstConnected<Part extends { itemId: string; element: HTMLElement }>(
  parts: Iterable<Part>,
  itemId: string,
): Part | null {
  let first: Part | null = null;

  for (const part of parts) {
    if (part.itemId !== itemId || !part.element.isConnected) continue;

    if (first === null || part.element.compareDocumentPosition(first.element) & FOLLOWING) {
      first = part;
    }
  }

  return first;
}

/** The requested item, or the first one when it is not in the collection. */
export function resolveActive(itemId: string | null, ids: readonly string[]): string | null {
  return itemId !== null && ids.includes(itemId) ? itemId : (ids[0] ?? null);
}

/** The collection the requested item was last seen in. */
export type LastSeen = { itemId: string; ids: readonly string[] } | null;

/** The active item a render shows, and what it remembers of where the item was last seen. */
export type ResolvedActive = { activeId: string | null; seen: LastSeen };

/**
 * The active item a render shows, and what to remember of it. A requested item that left the
 * collection resolves to its neighbour, so a controlled parent's removed item does not jump to
 * the first one before the parent has picked another.
 */
export function activeFor(
  requested: string | null,
  ids: readonly string[],
  seen: LastSeen,
): ResolvedActive {
  if (requested !== null && ids.includes(requested)) {
    const same = seen?.itemId === requested && seen.ids === ids;

    return { activeId: requested, seen: same ? seen : { itemId: requested, ids } };
  }

  if (requested !== null && seen !== null && seen.itemId === requested) {
    return { activeId: neighbourAfterRemoval(seen.ids, ids, requested) ?? ids[0] ?? null, seen };
  }

  return { activeId: ids[0] ?? null, seen };
}

/** The collection for `payload`. */
export function collectionOf(
  itemIds: RootItemIds | undefined,
  payload: string | null,
): readonly string[] | undefined {
  return itemIds instanceof Function ? itemIds(payload) : itemIds;
}

/**
 * The gallery's parts by item ID and its requests. A framework layer owns the gallery state and
 * renders it; this decides open and active-item state against a controlled parent, and finds the
 * triggers, slides, media and zoom surfaces the viewer morphs between.
 *
 * The layer calls `rendered` as each render's values land, before any layout effect reads them,
 * then `flush` and `committed` after it commits.
 */
export function createGalleryRoot({ send, driver, owner, warn }: GalleryRootOptions) {
  // What the consumer passed, as of the latest render.
  const props: Cell<RootProps> = {
    current: { controlledOpen: false, controlledActive: false, controlledPayload: false },
  };

  const registrations = new Map<symbol, Registration>();
  const triggers = new Set<TriggerRegistration>();
  const slideParts = new Set<SlideRegistration>();
  const mediaParts = new Set<MediaSource>();
  const zoomParts = new Set<ZoomRegistration>();
  const zoomListeners = new Set<() => void>();
  const slidesListeners = new Set<() => void>();
  const warned = new Set<string>();

  let ids: readonly string[] = [];
  let phase: Phase = "closed";
  let activeId: string | null = null;
  let payload: string | null = null;
  let requested: string | null = null;
  let askedActive: string | null = null;
  let askedAt = 0;
  let pendingOpen: PendingOpen | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  let drivenOpen = false;
  let drivenClose = false;
  let defaultOpened = false;
  let emptied = false;
  let flushQueued = false;
  let zoomNotifyQueued = false;
  let slidesHandle: SlidesHandle | null = null;
  let previousActive: string | null = null;
  let itemsFor: { itemIds: readonly string[]; payload: string | null } | null = null;

  const warnOnce = (key: string, message: string) => {
    if (warned.has(key)) return;

    warned.add(key);
    warn(message);
  };

  // Without a viewer, the phases still advance so the state stays truthful.
  const run = (): RootDriver =>
    driver() ?? {
      open: (itemId) => {
        send({ type: "open-requested", itemId, restart: true });
        send({ type: "opened" });

        return true;
      },
      close: () => {
        send({ type: "close-requested" });
        send({ type: "closed" });
      },
    };

  const flush = () => {
    flushQueued = false;

    const ordered = documentOrder(registrations.values());

    for (const id of duplicateIds(ordered)) {
      warnOnce(`duplicate:${id}`, `more than one item is registered as "${id}".`);
    }

    ids = [...new Set(ordered)];
    send({ type: "items-registered", itemIds: ids });
  };

  const queueFlush = () => {
    // The layer flushes after its parts' effects. A part that registers without the layer
    // rendering again still lands before the next frame.
    if (flushQueued) return;

    flushQueued = true;
    queueMicrotask(flush);
  };

  const registerItem = (itemId: string, node: Element | null = null) => {
    const key = Symbol(itemId);

    registrations.set(key, { itemId, node });
    queueFlush();

    return () => {
      registrations.delete(key);
      queueFlush();
    };
  };

  const triggerFor = (itemId: string): TriggerSource | null => {
    const first = firstConnected(triggers, itemId);

    if (!first) return null;

    const media = first.media?.() ?? first.element.querySelector("img");

    return { itemId, element: first.element, media };
  };

  // The current item's trigger owns the dialog, so its `aria-expanded` and default focus
  // return follow navigation, not the opening press.
  const syncOwner = () => {
    const itemId = phase === "closed" ? null : activeId;

    owner((itemId === null ? null : triggerFor(itemId))?.element.id || null);
  };

  const notifyZoom = () => {
    for (const listener of zoomListeners) listener();
  };

  // Every slide of an opening viewer registers its surface at once: tell the listeners once.
  const queueZoomNotify = () => {
    if (zoomNotifyQueued) return;

    zoomNotifyQueued = true;
    queueMicrotask(() => {
      zoomNotifyQueued = false;
      notifyZoom();
    });
  };

  const notifySlides = () => {
    for (const listener of slidesListeners) listener();
  };

  const listen = (listeners: Set<() => void>) => (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  };

  /** Adds a part to a set, calling `changed` as it comes and goes. */
  const register =
    <Part>(parts: Set<Part>, changed?: () => void) =>
    (part: Part) => {
      parts.add(part);
      changed?.();

      return () => {
        parts.delete(part);
        changed?.();
      };
    };

  const askParentForActive = (itemId: string) => {
    if (askedActive === itemId) return;

    askedActive = itemId;
    askedAt = performance.now();
    props.current.onActiveIdChange?.(itemId);
  };

  /** A request the parent has to answer. A newer request, a close, or silence replaces it. */
  const holdForParent = (pending: PendingOpen) => {
    pendingOpen = pending;
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => {
      if (pendingOpen === pending) pendingOpen = null;
    }, REQUEST_LAPSE_MS);
  };

  /**
   * The active item the consumer knows of. None when the item it chose left the collection,
   * as after a switch of gallery, so pressing the new gallery's first item still reports it.
   */
  const knownActive = () => (requested !== null && ids.includes(requested) ? activeId : null);

  /** Starts the driver, then reports what changed. */
  const startOpen = (itemId: string, intent: OpenIntent) => {
    const wasClosed = !isOpening(phase);
    const changed = itemId !== knownActive();

    if (!run().open(itemId, intent)) return false;

    drivenClose = false;

    if (!props.current.controlledActive && changed) {
      activeId = itemId;
      props.current.onActiveIdChange?.(itemId);
    }

    if (!props.current.controlledOpen && wasClosed) props.current.onOpenChange?.(true);

    return true;
  };

  /**
   * Asks to open on `itemId`. False when it is not registered, or the driver could not start.
   * A `payload` other than the current one is asked for first, and the open follows it.
   */
  const requestOpen = (
    itemId: string,
    intent: OpenIntent = { reason: "trigger" },
    next?: string,
  ): boolean => {
    const current = props.current;

    if (next !== undefined && next !== payload) {
      // The viewer can only open on the payload's collection once the root holds it.
      // `committed` opens it then, or drops the request if a controlled parent refuses.
      if (!collectionOf(current.itemIds, next)?.includes(itemId)) {
        warnOnce(`unmatched:${itemId}`, `the payload's itemIds do not include "${itemId}".`);

        return false;
      }

      holdForParent({
        itemId,
        intent,
        awaitsActive: false,
        activeBefore: requested,
        awaitsPayload: { payload: next, before: payload },
      });

      if (!current.controlledPayload) send({ type: "payload-changed", payload: next });

      current.onPayloadChange?.(next);

      return true;
    }

    if (!ids.includes(itemId)) {
      warnOnce(`unmatched:${itemId}`, `nothing is registered as "${itemId}", so it cannot open.`);

      return false;
    }

    if (current.controlledActive && itemId !== knownActive()) askParentForActive(itemId);

    if (current.controlledOpen) {
      // The parent decides. `committed` starts the morph once `open` arrives.
      holdForParent({ itemId, intent, awaitsActive: false, activeBefore: requested });

      // Read again: a parent that answered the item at once has rendered new callbacks.
      if (!isOpening(phase)) props.current.onOpenChange?.(true);

      return true;
    }

    if (current.controlledActive && itemId !== knownActive()) {
      // Refusing the item refuses the open, so the viewer never shows an item the parent declined.
      holdForParent({ itemId, intent, awaitsActive: true, activeBefore: requested });

      return true;
    }

    return startOpen(itemId, intent);
  };

  const requestClose = () => {
    if (!isOpening(phase)) return;

    pendingOpen = null;
    props.current.onOpenChange?.(false);

    if (!props.current.controlledOpen) run().close();
  };

  return {
    /** Takes a render's resolved values and props. Call it before any layout effect can read them. */
    rendered(render: RootRender, next: RootProps) {
      props.current = next;
      ({ phase, activeId, payload, requested } = render);

      if (render.activeProp !== undefined && render.activeProp === askedActive) askedActive = null;
    },

    /** Orders the registered items and hands them to the state, then finds the owning trigger. */
    flush() {
      flush();
      syncOwner();
    },

    /**
     * Follows a controlled `open`, a controlled active item an open waits on, the initial
     * `defaultOpen`, and an emptied collection, then reports an active item that left the
     * collection. Call it after every commit, so a phase that drifted from the prop, as a
     * View Transition opening can, is put right.
     */
    committed(commit: RootCommit) {
      const { controlledOpen, controlledActive } = props.current;
      const waiting = pendingOpen?.awaitsPayload;

      if (pendingOpen && waiting) {
        const { itemId, intent } = pendingOpen;
        // The viewer has rendered the payload's collection once the state holds it.
        const answer = payloadAnswer(waiting, commit.payload, commit.itemIds, itemId);

        if (answer !== "waiting") pendingOpen = null;

        if (answer === "open") requestOpen(itemId, intent);
      } else if (pendingOpen && !ids.includes(pendingOpen.itemId)) {
        // A request for an item that has since left the collection is void.
        pendingOpen = null;
      }

      const pending = pendingOpen;

      // A View Transition close stays "open" until its update callback runs. One close per
      // closing, so a commit in between does not start a second transition.
      if (!isOpening(commit.phase)) drivenClose = false;

      if (controlledOpen && commit.open) {
        if (!drivenOpen && ids.length > 0) {
          const itemId =
            pending && !controlledActive ? pending.itemId : resolveActive(requested, ids);

          // Set first, so a host that commits from inside the driver does not open twice.
          drivenOpen = true;

          if (itemId && startOpen(itemId, pending?.intent ?? { reason: "programmatic" })) {
            pendingOpen = null;
          } else {
            drivenOpen = false;
          }
        }
      } else if (controlledOpen) {
        drivenOpen = false;

        if (isOpening(commit.phase) && !drivenClose) {
          drivenClose = true;
          run().close();
        }
      } else if (pending?.awaitsActive) {
        // Accepted: open on it. Answered with another item: refused. Otherwise still waiting.
        if (knownActive() === pending.itemId) {
          pendingOpen = null;
          startOpen(pending.itemId, pending.intent);
        } else if (requested !== pending.activeBefore) {
          pendingOpen = null;
        }
      }

      const initial = resolveActive(requested, ids);

      if (!controlledOpen && commit.defaultOpen && !defaultOpened && initial !== null) {
        defaultOpened = true;
        defaultOpened = run().open(initial, { reason: "programmatic" });
      }

      if (ids.length > 0) {
        emptied = false;
      } else if (isOpening(commit.phase) && !emptied) {
        emptied = true;
        requestClose();
      }

      // An active item that left the collection hands over to its neighbour. The consumer
      // only hears about it here, because no request made the change. The payload the
      // collection was built for tells another gallery from a removal: its items register a
      // render after the payload changes.
      const previous = previousActive;
      const built = itemsFor ?? { itemIds: commit.itemIds, payload: commit.payload };
      const galleryChanged = built.itemIds !== commit.itemIds && built.payload !== commit.payload;

      previousActive = commit.activeId;

      if (built.itemIds !== commit.itemIds || !itemsFor) {
        itemsFor = { itemIds: commit.itemIds, payload: commit.payload };
      }

      const next = commit.activeId;

      if (previous === null || next === null || previous === next) return;

      // Another gallery replaced the collection: the press that chose it names the item.
      if (galleryChanged || commit.itemIds.includes(previous)) return;

      // The parent picked the replacement itself in the same update.
      if (controlledActive && next === commit.activeProp) return;

      if (controlledActive) askParentForActive(next);
      else props.current.onActiveIdChange?.(next);
    },

    requestOpen,
    requestClose,

    /** Asks to make `itemId` active. Safe on a hot path: an unchanged ID does nothing. */
    requestActive(itemId: string) {
      if (!ids.includes(itemId)) return;

      if (itemId === activeId) {
        // Back on the item the parent kept, so the next swipe away may ask again.
        askedActive = null;

        return;
      }

      if (props.current.controlledActive) {
        askParentForActive(itemId);

        return;
      }

      activeId = itemId;
      send({ type: "active-changed", itemId });
      props.current.onActiveIdChange?.(itemId);
    },

    /** Opens on the item of the trigger `element` belongs to, as a press on it would. */
    triggerPressed(element: Element | undefined) {
      for (const trigger of triggers) {
        if (trigger.element === element) {
          requestOpen(trigger.itemId, { reason: "trigger" }, trigger.payload?.());

          return;
        }
      }
    },

    /** The active item as of the latest request, before the layer renders it. */
    latestActiveId: () => activeId,

    /** How long a controlled parent may still answer a request for `itemId`, in ms. 0 when none waits. */
    answerWait: (itemId: string | null) =>
      itemId !== null && itemId === askedActive
        ? Math.max(0, askedAt + REQUEST_LAPSE_MS - performance.now())
        : 0,

    /** Registers an item. Its node, when given, places it in navigation order by document position. */
    registerItem,

    /** Registers a trigger as its item's morph source and focus target. */
    registerTrigger: register(triggers, () => queueMicrotask(syncOwner)),

    /** The first trigger still on the page for `itemId`, in document order. */
    triggerFor,

    /**
     * Calls the consumer's `revealItem` for `itemId` and returns what it answered: `false`
     * when it threw. Null when the root has no `revealItem`.
     */
    revealItem(itemId: string): { result: RevealResult } | null {
      const reveal = props.current.revealItem;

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

    registerSlide: register(slideParts),
    slideFor: (itemId: string) => firstConnected(slideParts, itemId)?.element ?? null,

    /** The item a slide element belongs to. */
    slideItem(element: Element) {
      for (const slide of slideParts) {
        if (slide.element === element) return slide.itemId;
      }

      return null;
    },

    registerMedia: register(mediaParts),
    mediaFor: (itemId: string) => firstConnected(mediaParts, itemId),

    registerZoom: register(zoomParts, queueZoomNotify),
    zoomFor: (itemId: string) => firstConnected(zoomParts, itemId)?.element ?? null,
    zoomHintFor: (itemId: string) => firstConnected(zoomParts, itemId)?.maxScale,
    subscribeZoom: listen(zoomListeners),
    notifyZoom,

    /** Registers the slide track. One track per root. */
    registerSlides(handle: SlidesHandle) {
      if (slidesHandle && slidesHandle.element !== handle.element) {
        warn("more than one <OmbraSlides> is mounted in one root; the latest one is used.");
      }

      slidesHandle = handle;
      notifySlides();

      return () => {
        if (slidesHandle !== handle) return;

        slidesHandle = null;
        notifySlides();
      };
    },

    slides: () => slidesHandle,
    subscribeSlides: listen(slidesListeners),

    warnOnce,

    /** Drops a waiting request with its timer. */
    destroy() {
      clearTimeout(pendingTimer);
      pendingOpen = null;
    },
  };
}

export type GalleryRoot = ReturnType<typeof createGalleryRoot>;

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
