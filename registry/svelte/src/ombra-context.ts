import type { GalleryRoot } from "@useombra/core/gallery-root";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { ThumbnailStrip } from "@useombra/core/thumbnail-strip";
import type { MorphEngine, OmbraGalleryItem } from "@useombra/core/types";
import type { Viewer } from "@useombra/core/viewer";
import { createContext, getContext, setContext } from "svelte";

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
};

/** What `OmbraSlides` tells its slides. Both answers are reactive. */
export type OmbraTrackContext = {
  active: (itemId: string) => boolean;
  /** Whether the slide is near enough to view to hold its content. */
  mounted: (itemId: string) => boolean;
};

export const [useOmbraRoot, setOmbraRoot] = createContext<OmbraRootContext>();

/** The viewer `OmbraPortal` runs, for the parts inside it. */
export const [useOmbraViewer, setOmbraViewer] = createContext<{
  viewer: Viewer;
  /** The content's state, as data attributes. */
  readonly attributes: Readonly<Record<`data-${string}`, string>>;
  /** Whether the active slide has an `OmbraZoom`. */
  readonly zoomable: boolean;
  /** Whether the active photo rests above its fitted size. */
  readonly zoomed: boolean;
}>();

export const [useOmbraTrack, setOmbraTrack] = createContext<OmbraTrackContext>();

/** The item of the `OmbraSlide` a part renders in. */
export const [useOmbraSlide, setOmbraSlide] = createContext<() => string>();

/** The items of the `OmbraGallery` a layout renders in, such as `OmbraBento` or your own. */
export const [useOmbraGalleryItems, setOmbraGalleryItems] =
  createContext<() => readonly OmbraGalleryItem[]>();

const STRIP = Symbol("ombra-strip");

/** Set by `OmbraThumbnails`. Reports whether a thumbnail is near the strip's view. */
export function setOmbraStrip(watch: ThumbnailStrip["watch"]) {
  setContext(STRIP, watch);
}

/** Undefined for a thumbnail outside a strip. */
export function useOmbraStrip(): ThumbnailStrip["watch"] | undefined {
  return getContext(STRIP);
}

/**
 * The viewer's round action buttons. Repeated taps must not invoke Safari's native double-tap
 * zoom, so they set `touch-action: manipulation`.
 */
export const ACTION_CLASSES =
  "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30";

/** The viewer's colours, and the values a consumer's styles can read from it. */
export const SURFACE_CLASSES =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";
