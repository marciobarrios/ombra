import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement, SURFACE_CLASSES } from "./ombra-element";

/** The viewer's surface, behind its content. */
export class OmbraBackdropElement extends OmbraElement {
  protected override readonly order = ORDER.backdrop;

  protected mount(gallery: Gallery): MountedPart {
    const { driver } = gallery.viewer;

    this.dataset.slot ??= "ombra-backdrop";
    this.addClasses(`${SURFACE_CLASSES} bg-(--ombra-surface)`);
    driver.mount("backdrop", this);

    const detach = gallery.dialog.attach("backdrop", this);

    return {
      paint: () => {
        setAttributes(this, { "data-phase": gallery.state.phase });
      },
      stop: () => {
        detach();
        driver.mount("backdrop", null);
      },
    };
  }
}
