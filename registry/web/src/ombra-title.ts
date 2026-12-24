import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

/** The dialog's name, a level 2 heading. Add `sr-only` to name it without showing the text. */
export class OmbraTitleElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  protected mount({ dialog }: Gallery): MountedPart {
    this.addClasses("block");
    setAttributes(this, { "data-slot": "ombra-title", role: "heading", "aria-level": 2 });

    return { stop: dialog.attach("title", this) };
  }
}
