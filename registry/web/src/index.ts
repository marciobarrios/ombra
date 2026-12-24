import { OmbraBackdropElement } from "./ombra-backdrop";
import { OmbraCloseElement } from "./ombra-close";
import { OmbraContentElement } from "./ombra-content";
import { OmbraMediaElement } from "./ombra-media";
import { OmbraPortalElement } from "./ombra-portal";
import { OmbraRootElement } from "./ombra-root";
import { OmbraSlideElement } from "./ombra-slide";
import { OmbraSlidesElement } from "./ombra-slides";
import { OmbraTitleElement } from "./ombra-title";
import { OmbraTriggerElement } from "./ombra-trigger";

declare global {
  interface HTMLElementTagNameMap {
    "ombra-root": OmbraRootElement;
    "ombra-trigger": OmbraTriggerElement;
    "ombra-portal": OmbraPortalElement;
    "ombra-backdrop": OmbraBackdropElement;
    "ombra-content": OmbraContentElement;
    "ombra-title": OmbraTitleElement;
    "ombra-close": OmbraCloseElement;
    "ombra-slides": OmbraSlidesElement;
    "ombra-slide": OmbraSlideElement;
    "ombra-media": OmbraMediaElement;
  }

  interface HTMLElementEventMap {
    "ombra-render": Event;
  }
}

// Importing this module registers the elements. The root comes first: a part already on the page
// looks for it as soon as its own tag is defined.
const elements = [
  ["ombra-root", OmbraRootElement],
  ["ombra-trigger", OmbraTriggerElement],
  ["ombra-portal", OmbraPortalElement],
  ["ombra-backdrop", OmbraBackdropElement],
  ["ombra-content", OmbraContentElement],
  ["ombra-title", OmbraTitleElement],
  ["ombra-close", OmbraCloseElement],
  ["ombra-slides", OmbraSlidesElement],
  ["ombra-slide", OmbraSlideElement],
  ["ombra-media", OmbraMediaElement],
] as const;

// A server has no registry, and a page can load this module twice.
if (typeof customElements !== "undefined") {
  for (const [name, element] of elements) {
    if (!customElements.get(name)) customElements.define(name, element);
  }
}

export {
  OmbraBackdropElement,
  OmbraCloseElement,
  OmbraContentElement,
  OmbraMediaElement,
  OmbraPortalElement,
  OmbraRootElement,
  OmbraSlideElement,
  OmbraSlidesElement,
  OmbraTitleElement,
  OmbraTriggerElement,
};
