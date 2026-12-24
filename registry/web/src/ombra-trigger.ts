import type { Gallery, MountedPart } from "./gallery";
import { OmbraElement } from "./ombra-element";

/**
 * Makes the button inside it open an item, the one `item-id` names. The morph flies from the
 * button's first image.
 */
export class OmbraTriggerElement extends OmbraElement {
  protected mount(gallery: Gallery): MountedPart {
    this.addClasses("contents");

    const button = this.querySelector("button");
    const itemId = this.getAttribute("item-id");

    if (!button && document.readyState === "loading") return this.#waitForButton(gallery);

    if (!button || itemId === null) {
      console.warn("Ombra: <ombra-trigger> needs an item-id and a button inside it.");

      return { stop: () => undefined };
    }

    button.dataset.slot = "ombra-trigger";

    const stops = [
      // This element gives the item its place, which a button the page takes away would lose.
      gallery.root.registerItem(itemId, this),
      gallery.root.registerTrigger({ itemId, element: button }),
      gallery.dialog.trigger(button, itemId),
    ];

    return {
      stop: () => {
        for (const stop of stops) stop();
      },
    };
  }

  /** A script that runs before the page has loaded sees this element before its button. */
  #waitForButton(gallery: Gallery): MountedPart {
    let late: MountedPart | null = null;

    const loaded = () => {
      late = this.mount(gallery);
    };

    document.addEventListener("DOMContentLoaded", loaded, { once: true });

    return {
      stop: () => {
        document.removeEventListener("DOMContentLoaded", loaded);
        late?.stop();
      },
    };
  }
}
