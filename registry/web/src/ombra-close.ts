import type { Gallery, MountedPart } from "./gallery";
import { buttonIn } from "./ombra-action";
import { ORDER, OmbraElement } from "./ombra-element";

/** Makes the button inside it close the viewer. Give the button text or an `aria-label`. */
export class OmbraCloseElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  protected mount({ dialog }: Gallery): MountedPart {
    this.addClasses("contents");

    const button = buttonIn(this);

    return {
      stop: button ? dialog.attach("close", button, { id: "close" }) : () => undefined,
    };
  }
}
