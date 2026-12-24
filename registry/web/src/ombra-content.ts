import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { ORDER, OmbraElement, SURFACE_CLASSES } from "./ombra-element";

/**
 * The dialog, as large as the viewport. It publishes `--ombra-pull` and `--ombra-zoom` for the
 * styles of what it holds. A `keydown` listener that prevents a key replaces the viewer's shortcut.
 */
export class OmbraContentElement extends OmbraElement {
  protected override readonly order = ORDER.content;

  protected mount(gallery: Gallery): MountedPart {
    const { viewer, dialog } = gallery;

    const pressed = (event: KeyboardEvent) => {
      viewer.keydown(event, this);
    };

    this.dataset.slot ??= "ombra-content";
    this.addClasses(
      `${SURFACE_CLASSES} m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-transparent p-0 text-(--ombra-ink) outline-none [--ombra-zoom:1]`,
    );
    viewer.mountPopup(this);
    this.addEventListener("keydown", pressed);

    const detach = dialog.content(
      this,
      () => this.querySelector<HTMLElement>("[data-slot=ombra-close]") ?? this,
    );

    return {
      paint: () => {
        setAttributes(this, gallery.attributes());
      },
      stop: () => {
        detach();
        this.removeEventListener("keydown", pressed);
        viewer.mountPopup(null);
      },
    };
  }
}
