import type { GalleryRoot } from "@useombra/core/gallery-root";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import type { Viewer } from "@useombra/core/viewer";
import { createContext } from "svelte";

/** What `OmbraRoot` gives its parts. The getters are reactive; the rest never changes. */
export type OmbraRootContext = {
  root: GalleryRoot;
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

/** The viewer `OmbraPortal` runs, for the backdrop and the content it drives. */
export const [useOmbraViewer, setOmbraViewer] = createContext<{
  viewer: Viewer;
  /** The content's state, as data attributes. */
  readonly attributes: Readonly<Record<`data-${string}`, string>>;
}>();

export const [useOmbraTrack, setOmbraTrack] = createContext<OmbraTrackContext>();

/** The item of the `OmbraSlide` a part renders in. */
export const [useOmbraSlide, setOmbraSlide] = createContext<() => string>();

/** The viewer's colours, and the values a consumer's styles can read from it. */
export const SURFACE_CLASSES =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";
