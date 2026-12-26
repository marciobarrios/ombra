import { activeIndex } from "@useombra/core/gallery-state";

import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement } from "./ombra-element";

export type CounterState = {
  activeId: string | null;
  /** Zero-based position of the active item, or -1 when there is none. */
  index: number;
  /** One-based position of the active item, or 0 when there is none. */
  position: number;
  count: number;
};

/** The active item's position. It shows `1 / 12` unless `format` says otherwise. */
export class OmbraCounterElement extends OmbraElement {
  protected override readonly order = ORDER.control;

  /** Formats the text from the position and count. */
  // Declared only, so a page can set it before the element is defined.
  declare format?: (counter: CounterState) => string;

  protected mount(gallery: Gallery): MountedPart {
    this.dataset.slot = "ombra-counter";

    return {
      paint: () => {
        const { activeId, itemIds } = gallery.state;
        const index = activeIndex(gallery.state);
        const counter = { activeId, index, position: index + 1, count: itemIds.length };
        const text = this.format?.(counter) ?? `${counter.position} / ${counter.count}`;

        setAttributes(this, { "data-position": counter.position, "data-count": counter.count });

        if (this.textContent !== text) this.textContent = text;
      },
      stop: () => undefined,
    };
  }
}
