import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

/**
 * The active photo's caption. Write it as `ombra-render` fires on the root. It is the dialog's
 * description, and one line tall, so a longer caption is cut instead of pushing the photo or the
 * controls. A dialog has one description: a second visible copy, such as one in each slide, sets
 * `described="false"`.
 */
export class OmbraCaptionElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  protected mount({ dialog }: Gallery): MountedPart {
    this.dataset.slot = "ombra-caption";
    // Overflow stays hidden: Safari requires a scrollable caption to be keyboard-focusable.
    this.addClasses(
      "block box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80",
    );

    return {
      stop:
        this.getAttribute("described") === "false"
          ? () => undefined
          : dialog.attach("description", this),
    };
  }
}
