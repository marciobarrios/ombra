import type { Gallery, MountedPart } from "./gallery";
import { onChange } from "./on-change";
import { ORDER, OmbraElement } from "./ombra-element";

/**
 * The active photo's caption. Write it as `ombra-render` fires on the root. It is the dialog's
 * description, and one line tall, so a longer caption is cut instead of pushing the photo or the
 * controls. A dialog has one description: a second visible copy, such as one in each slide, sets
 * `described="false"`, which can change while the viewer is open.
 */
export class OmbraCaptionElement extends OmbraElement {
  static readonly observedAttributes = ["described"];

  #describe: (() => void) | null = null;

  protected override readonly order = ORDER.control;

  protected mount({ dialog }: Gallery): MountedPart {
    this.dataset.slot = "ombra-caption";
    // Overflow stays hidden: Safari requires a scrollable caption to be keyboard-focusable.
    this.addClasses(
      "block box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80",
    );

    const described = onChange((on: boolean) => {
      if (!on) return undefined;

      const detach = dialog.attach("description", this);

      return () => {
        detach();
        // Another caption takes the description's ID next.
        this.removeAttribute("id");
      };
    });

    const describe = () => {
      described.set(this.getAttribute("described") !== "false");
    };

    this.#describe = describe;
    describe();

    return {
      stop: () => {
        this.#describe = null;
        described.stop();
      },
    };
  }

  attributeChangedCallback() {
    this.#describe?.();
  }
}
