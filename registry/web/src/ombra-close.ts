import { cn } from "cn";

import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

// Repeated taps must not invoke Safari's native double-tap zoom, so it sets `touch-action`.
const ACTION_CLASSES =
  "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30";

/** Makes the button inside it close the viewer. Give the button text or an `aria-label`. */
export class OmbraCloseElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  #button: HTMLButtonElement | null = null;

  protected mount({ dialog }: Gallery): MountedPart {
    const button = this.querySelector("button");

    this.addClasses("contents");

    if (!button) {
      console.warn("Ombra: <ombra-close> needs a button inside it.");

      return { stop: () => undefined };
    }

    if (this.#button !== button) {
      this.#button = button;
      button.dataset.slot = "ombra-close";
      button.className = cn(ACTION_CLASSES, button.className);
    }

    return { stop: dialog.attach("close", button, { id: "close" }) };
  }
}
