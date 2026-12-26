import type { Gallery } from "./gallery";
import { OmbraActionElement } from "./ombra-action";

/**
 * Makes the button inside it go to an item, the one `item-id` names. The button carries
 * `data-active` and `aria-current` while that item is active. Give it an `aria-label`: a strip only
 * fills the thumbnails near view, and an unnamed one always.
 */
export class OmbraThumbnailElement extends OmbraActionElement {
  protected override readonly buttonClasses =
    "size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100";

  get #itemId(): string {
    return this.getAttribute("item-id") ?? "";
  }

  protected off() {
    return false;
  }

  protected press(gallery: Gallery) {
    gallery.goTo(this.#itemId);
  }

  protected override buttonAttributes({ state }: Gallery) {
    const active = state.activeId === this.#itemId;

    return { "data-active": active ? "true" : "false", "aria-current": active ? "true" : null };
  }
}
