import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { OmbraElement } from "./ombra-element";

/**
 * One item's snap box, for the item `item-id` names. It keeps its size while a photo is pulled, so
 * the track never snaps under a gesture. Never transform it: browsers take snap positions from the
 * transformed box.
 */
export class OmbraSlideElement extends OmbraElement {
  protected mount({ root }: Gallery): MountedPart {
    this.addClasses(
      "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1 transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0",
    );
    setAttributes(this, {
      "data-slot": "ombra-slide",
      role: "group",
      "aria-roledescription": this.getAttribute("aria-roledescription") ?? "slide",
    });

    return {
      stop: root.registerSlide({ itemId: this.getAttribute("item-id") ?? "", element: this }),
    };
  }
}
