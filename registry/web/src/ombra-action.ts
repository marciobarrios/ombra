import { keepFocusInDialog } from "@useombra/core/focus-return";
import { cn } from "cn";

import { setAttributes } from "./attributes";
import type { Attributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

// Repeated taps must not invoke Safari's native double-tap zoom, so it sets `touch-action`.
const ACTION_CLASSES =
  "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30";

const styled = new WeakSet<HTMLButtonElement>();

/** The page's button inside a control. It takes the control's name as its slot, and its classes. */
export function buttonIn(
  control: HTMLElement,
  classes: string = ACTION_CLASSES,
): HTMLButtonElement | null {
  const button = control.querySelector("button");

  if (!button) {
    console.warn(`Ombra: <${control.localName}> needs a button inside it.`);

    return null;
  }

  if (!styled.has(button)) {
    styled.add(button);
    button.dataset.slot = control.localName;
    button.className = cn(classes, button.className);
  }

  return button;
}

/**
 * A control around the page's own button. The page's click listeners on the button run first, and
 * `preventDefault()` in one cancels the control's action.
 */
export abstract class OmbraActionElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  protected readonly buttonClasses: string = ACTION_CLASSES;

  /** Whether the control has nothing to do, which disables its button. */
  protected abstract off(gallery: Gallery): boolean;

  protected abstract press(gallery: Gallery): void;

  /** What else a render writes to the button. */
  protected buttonAttributes(_gallery: Gallery): Attributes {
    return {};
  }

  protected mount(gallery: Gallery): MountedPart {
    this.addClasses("contents");

    const button = buttonIn(this, this.buttonClasses);

    if (!button) return { stop: () => undefined };

    const pressed = (event: MouseEvent) => {
      if (!event.defaultPrevented) this.press(gallery);
    };

    const blurred = (event: FocusEvent) => {
      keepFocusInDialog(button, event.relatedTarget);
    };

    this.addEventListener("click", pressed);
    this.addEventListener("focusout", blurred);

    return {
      paint: () => {
        const off = this.off(gallery);

        setAttributes(button, {
          ...this.buttonAttributes(gallery),
          disabled: off,
          "data-disabled": off,
        });
      },
      stop: () => {
        this.removeEventListener("click", pressed);
        this.removeEventListener("focusout", blurred);
      },
    };
  }
}
