import { cn } from "cn";

import type { Gallery, MountedPart } from "./gallery";

const onServer = typeof HTMLElement === "undefined";

/** `HTMLElement`, or an empty class on a server, where a page only imports the elements. */
// SAFETY: a server never makes an element, so nothing reads what the empty class lacks.
export const PageElement = onServer ? (class {} as typeof HTMLElement) : HTMLElement;

/** The gallery of each `<ombra-root>`, and of the place in the body its viewer opens in. */
export const galleries = new WeakMap<Element, Gallery>();

/** Marks the place in the body a viewer opens in. */
export const VIEWER_HOST = "[data-slot=ombra-portal]";

/** The elements that hold a gallery: the root, and the recipes that are one. */
const ROOTS = "ombra-root, ombra-gallery, ombra-album";

/** The order the parts of an opening viewer mount in: a part before the one it sits in. */
export const ORDER = { page: 0, slides: 0, control: 1, backdrop: 2, content: 3 } as const;

/** The viewer's colours, and the values the page's styles can read from it. */
export const SURFACE_CLASSES =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";

/**
 * A part of a gallery as a custom element. It lives in the page's own DOM, with no shadow root, so
 * the page's classes and styles reach it. It mounts as it enters the page and stops as it leaves.
 */
export abstract class OmbraElement extends PageElement {
  #remove: (() => void) | null = null;
  #styled = false;

  protected readonly order: number = ORDER.page;

  protected abstract mount(gallery: Gallery): MountedPart;

  /** The item of the `<ombra-slide>` a part sits in. */
  protected get slideItemId(): string {
    return this.closest("ombra-slide")?.getAttribute("item-id") ?? "";
  }

  connectedCallback() {
    const owner = this.closest(`${ROOTS}, ${VIEWER_HOST}`);
    const gallery = owner && galleries.get(owner);

    if (!gallery) {
      console.warn(`Ombra: <${this.localName}> has to be inside <ombra-root>.`);

      return;
    }

    this.#remove = gallery.add({ order: this.order, mount: () => this.mount(gallery) });
  }

  disconnectedCallback() {
    this.#remove?.();
    this.#remove = null;
  }

  /** Adds the part's own classes, once. The page's classes win over them. */
  protected addClasses(classes: string) {
    if (this.#styled) return;

    this.#styled = true;
    this.className = cn(classes, this.className);
  }
}
