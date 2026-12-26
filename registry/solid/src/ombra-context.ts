import type { GalleryRoot } from "@useombra/core/gallery-root";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { ThumbnailStrip } from "@useombra/core/thumbnail-strip";
import type { MorphEngine, OmbraGalleryItem } from "@useombra/core/types";
import type { Viewer } from "@useombra/core/viewer";
import { createContext, createSignal, useContext } from "solid-js";
import type { Accessor } from "solid-js";

import type { PartEffects } from "./effects";

/** What `OmbraRoot` gives its parts. The getters are reactive; the rest never changes. */
export type OmbraRootContext = {
  root: GalleryRoot;
  /** The phase and collection. `activeId` and `payload` are the resolved ones, controlled or not. */
  readonly gallery: GalleryState;
  /** The morph asked for, before the session's fallback and reduced motion have their say. */
  readonly morph: MorphEngine;
  readonly morphFallback: OmbraMorphFallback;
  readonly slow: boolean;
  /** Whether the reader asks for reduced motion. */
  readonly reduced: boolean;
  send: (action: GalleryAction) => void;
  /** Set by `OmbraPortal`, which runs the viewer. */
  viewer: Cell<Viewer | null>;
  /** Goes to an item, as the arrow keys do. */
  goTo: (itemId: string) => void;
  /** Goes one item back or forward. */
  step: (by: -1 | 1) => void;
  /** Runs a part's effects in the order the core needs (`effects.ts`). */
  effect: PartEffects;
};

/** The viewer `OmbraPortal` runs, for the parts inside it. The getters are reactive. */
export type OmbraViewerContext = {
  viewer: Viewer;
  /**
   * The content's state, as data attributes: one object with getters. A new object in a spread
   * would make Solid render the element's children again.
   */
  readonly attributes: Readonly<Record<`data-${string}`, string>>;
  /** Whether the active slide has an `OmbraZoom`. */
  readonly zoomable: boolean;
  /** Whether the active photo rests above its fitted size. */
  readonly zoomed: boolean;
};

/** What `OmbraSlides` tells its slides. Both answers are reactive. */
export type OmbraTrackContext = {
  active: (itemId: string) => boolean;
  /** Whether the slide is near enough to view to hold its content. */
  mounted: (itemId: string) => boolean;
};

// Solid's `useContext` throws for a part used outside the one that provides its context.
export const RootContext = createContext<OmbraRootContext>();
export const ViewerContext = createContext<OmbraViewerContext>();
export const TrackContext = createContext<OmbraTrackContext>();

/** The item of the `OmbraSlide` a part renders in. */
export const SlideContext = createContext<Accessor<string>>();

/** Reports whether a thumbnail is near its strip's view. Null for a thumbnail outside a strip. */
export const StripContext = createContext<ThumbnailStrip["watch"] | null>(null);

/** Set by `OmbraGallery`, for the layout inside it. */
export const GalleryItemsContext = createContext<Accessor<readonly OmbraGalleryItem[]>>();

/** The items of the `OmbraGallery` a layout renders in, such as `OmbraBento` or your own. */
export const useOmbraGalleryItems = () => useContext(GalleryItemsContext);

/** An element UI SDK renders, which can be later than the part that asks for it. */
export const createElementSignal = <Node extends HTMLElement>() =>
  // Solid calls a ref while it builds the tree, where a write needs `ownedWrite`.
  createSignal<Node | null>(null, { ownedWrite: true });

/**
 * The viewer's round action buttons. Repeated taps must not invoke Safari's native double-tap
 * zoom, so they set `touch-action: manipulation`.
 */
export const ACTION_CLASSES =
  "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30";

/** The viewer's colours, and the values a consumer's styles can read from it. */
export const SURFACE_CLASSES =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";
