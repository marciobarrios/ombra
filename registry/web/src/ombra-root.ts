import type { Phase } from "@useombra/core/gallery-state";
import { parseMorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";

import { createGallery } from "./gallery";
import type { Gallery } from "./gallery";
import { PageElement, galleries } from "./ombra-element";

/**
 * Holds a gallery: its triggers, whose order in the page is the gallery's, and one
 * `<ombra-portal>` with the viewer.
 *
 * - `morph`: `flip` (the default), `vt` or `fade`. Reduced motion always fades.
 * - `morph-fallback`: `auto` (the default) steps down to a cheaper morph on a device that cannot
 *   keep up, and `off` never does.
 * - `slow`: triples every morph's duration, to inspect one frame by frame.
 *
 * It fires `ombra-render` each time its parts have written to the page, before the frame paints and
 * before a morph measures it. That is when to write what depends on the active item, such as a
 * caption.
 */
export class OmbraRootElement extends PageElement {
  static readonly observedAttributes = ["morph", "morph-fallback", "slow"];

  #gallery: Gallery | null = null;

  /** `closed` while no viewer is on the page. */
  get phase(): Phase {
    return this.#gallery?.state.phase ?? "closed";
  }

  /** The item the viewer shows, or the last one it did. */
  get activeId(): string | null {
    return this.#gallery?.state.activeId ?? null;
  }

  /** The gallery's items, in order. */
  get itemIds(): readonly string[] {
    return this.#gallery?.state.itemIds ?? [];
  }

  /** Goes to an item of the open viewer, as the arrow keys do. */
  goTo(itemId: string) {
    const gallery = this.#gallery;

    if (gallery) navigateTo(gallery.viewer.navigation(), itemId, behavior(gallery));
  }

  /** Goes one item back or forward. */
  step(by: -1 | 1) {
    const gallery = this.#gallery;

    if (gallery) stepFrom(gallery.viewer.navigation(), by, behavior(gallery));
  }

  connectedCallback() {
    this.classList.add("contents");

    const gallery = createGallery(
      () => ({
        engine: parseMorphEngine(this.getAttribute("morph")),
        fallback: this.getAttribute("morph-fallback") === "off" ? "off" : "auto",
        slow: this.hasAttribute("slow"),
      }),
      () => {
        this.dispatchEvent(new Event("ombra-render"));
      },
    );

    this.#gallery = gallery;
    galleries.set(this, gallery);
    gallery.queueRender();
  }

  disconnectedCallback() {
    this.#gallery?.destroy();
    this.#gallery = null;
    galleries.delete(this);
  }

  attributeChangedCallback() {
    this.#gallery?.queueRender();
  }
}

const behavior = (gallery: Gallery): ScrollBehavior => (gallery.reduced ? "auto" : "smooth");
