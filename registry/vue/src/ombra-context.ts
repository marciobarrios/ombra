import type { GalleryRoot } from "@useombra/core/gallery-root";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { MorphEngine } from "@useombra/core/types";
import type { Viewer } from "@useombra/core/viewer";
import { inject, onUnmounted, shallowRef, watch } from "vue";
import type { ComponentPublicInstance, InjectionKey } from "vue";

/** What Vue hands a template ref callback. */
export type RefNode = Element | ComponentPublicInstance | null;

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

/** The viewer `OmbraPortal` runs, for the backdrop and the content it drives. */
export type OmbraViewerContext = {
  viewer: Viewer;
  /** The content's state, as data attributes. */
  readonly attributes: Readonly<Record<`data-${string}`, string>>;
};

/** What `OmbraSlides` tells its slides. Both answers are reactive. */
export type OmbraTrackContext = {
  active: (itemId: string) => boolean;
  /** Whether the slide is near enough to view to hold its content. */
  mounted: (itemId: string) => boolean;
};

export const RootKey: InjectionKey<OmbraRootContext> = Symbol("ombra-root");
export const ViewerKey: InjectionKey<OmbraViewerContext> = Symbol("ombra-viewer");
export const TrackKey: InjectionKey<OmbraTrackContext> = Symbol("ombra-track");

/** The item of the `OmbraSlide` a part renders in. */
export const SlideKey: InjectionKey<() => string> = Symbol("ombra-slide");

function required<T>(key: InjectionKey<T>, where: string): T {
  const value = inject(key, null);

  if (value === null) throw new Error(`This Ombra part must be used inside <${where}>.`);

  return value;
}

export const useOmbraRoot = () => required(RootKey, "OmbraRoot");
export const useOmbraViewer = () => required(ViewerKey, "OmbraPortal");
export const useOmbraTrack = () => required(TrackKey, "OmbraSlides");
export const useOmbraSlide = () => required(SlideKey, "OmbraSlide");

/** The element a template ref callback receives, when it is one. */
export const elementOf = (node: RefNode): HTMLElement | null =>
  node instanceof HTMLElement ? node : null;

/**
 * A template ref callback that hands an element to `register` once it is on the page, and calls
 * the returned stop as it leaves. Vue calls a ref callback while it builds the tree, before the
 * tree is in the document, and again on every render; this registers after the render, and again
 * only for another element, or when `again` is called, as after a change to what it registers.
 */
export function registration(register: (element: HTMLElement) => (() => void) | undefined) {
  const element = shallowRef<HTMLElement | null>(null);
  let stop: (() => void) | undefined;

  const again = () => {
    stop?.();
    stop = element.value ? register(element.value) : undefined;
  };

  watch(element, again, { flush: "post" });

  onUnmounted(() => {
    stop?.();
    stop = undefined;
  });

  const bind = (node: RefNode) => {
    element.value = elementOf(node);
  };

  return { bind, again };
}

/** The viewer's colours, and the values a consumer's styles can read from it. */
export const SURFACE_CLASSES =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";
