import type { MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

/**
 * A region of controls a tap on the photo hides, and a second tap shows. While it is hidden it stays
 * in the tab order: focus inside it shows it again. Ombra's CSS fades it without changing its box.
 */
export class OmbraChromeElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  protected mount(): MountedPart {
    this.dataset.slot = "ombra-chrome";
    this.addClasses("block");

    return { stop: () => undefined };
  }
}
