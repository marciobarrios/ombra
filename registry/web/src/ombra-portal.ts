import type { Gallery, MountedPart } from "./gallery";
import { OmbraElement, galleries } from "./ombra-element";

/**
 * Holds the viewer in a `<template>`, so nothing in it loads until it opens. The viewer opens in the
 * body, above the page. Its elements are the same ones each time, so a listener on one stays.
 */
export class OmbraPortalElement extends OmbraElement {
  #host: HTMLElement | null = null;

  protected mount(gallery: Gallery): MountedPart {
    // It takes no place in the page's own layout, such as a cell of a grid.
    this.hidden = true;

    return {
      stop: gallery.setHost({
        show: () => {
          const host = this.#host ?? this.#fill();

          galleries.set(host, gallery);
          document.body.append(host);
        },
        hide: () => {
          this.#host?.remove();
        },
      }),
    };
  }

  #fill(): HTMLElement {
    const template = this.querySelector("template");
    const host = document.createElement("div");

    if (!template) console.warn("Ombra: <ombra-portal> needs the viewer in a <template>.");

    host.dataset.slot = "ombra-portal";
    host.append(template?.content ?? "");
    this.#host = host;

    return host;
  }
}
