import type { Gallery } from "./gallery";
import { OmbraActionElement } from "./ombra-action";

/**
 * Makes the button inside it go to the previous item. The first item disables it. Give the button
 * text or an `aria-label`.
 */
export class OmbraPreviousElement extends OmbraActionElement {
  protected off({ state, index }: Gallery) {
    return state.itemIds.length === 0 || index === 0;
  }

  protected press(gallery: Gallery) {
    gallery.step(-1);
  }
}

/**
 * Makes the button inside it go to the next item. The last item disables it. Give the button text
 * or an `aria-label`.
 */
export class OmbraNextElement extends OmbraActionElement {
  protected off({ state, index }: Gallery) {
    return index >= state.itemIds.length - 1;
  }

  protected press(gallery: Gallery) {
    gallery.step(1);
  }
}
