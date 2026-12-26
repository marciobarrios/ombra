import type { Gallery, MountedPart } from "./gallery";
import { OmbraElement } from "./ombra-element";

// UI SDK tells triggers apart by key, and one item can have several.
let triggers = 0;

/**
 * Makes the button inside it open an item, the one `item-id` names.
 *
 * - `media`: a selector for what the morph flies from, inside the button, for markup such as a
 *   poster that shares a box with its badge. Without it, that is the button's first image.
 * - `payload`: the key the press carries to the viewer, such as the ID of the message the photo
 *   belongs to. The root's `itemIds` builds the collection from it. Without one, the current
 *   collection stays.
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

    triggers += 1;

    const stops = [
      gallery.addTrigger(
        {
          itemId,
          element: button,
          media: () => {
            const selector = this.getAttribute("media");

            return selector === null ? null : button.querySelector<HTMLElement>(selector);
          },
          payload: () => this.getAttribute("payload") ?? undefined,
        },
        // This element gives the item its place, which a button the page takes away would lose.
        this,
      ),
      gallery.dialog.trigger(button, `${triggers}`),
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
