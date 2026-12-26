import { OmbraBackdropElement } from "./ombra-backdrop";
import { OmbraCaptionElement } from "./ombra-caption";
import { OmbraChromeElement } from "./ombra-chrome";
import { OmbraCloseElement } from "./ombra-close";
import { OmbraContentElement } from "./ombra-content";
import { OmbraCounterElement } from "./ombra-counter";
import { OmbraMediaElement } from "./ombra-media";
import { OmbraPortalElement } from "./ombra-portal";
import { OmbraRootElement } from "./ombra-root";
import { OmbraSlideElement } from "./ombra-slide";
import { OmbraSlidesElement } from "./ombra-slides";
import { OmbraNextElement, OmbraPreviousElement } from "./ombra-steps";
import { OmbraThumbnailElement } from "./ombra-thumbnail";
import { OmbraThumbnailsElement } from "./ombra-thumbnails";
import { OmbraTitleElement } from "./ombra-title";
import { OmbraTriggerElement } from "./ombra-trigger";
import { OmbraVideoElement } from "./ombra-video";
import {
  OmbraZoomElement,
  OmbraZoomInElement,
  OmbraZoomOutElement,
  OmbraZoomResetElement,
} from "./ombra-zoom";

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
    "ombra-caption": OmbraCaptionElement;
    "ombra-chrome": OmbraChromeElement;
    "ombra-counter": OmbraCounterElement;
    "ombra-next": OmbraNextElement;
    "ombra-previous": OmbraPreviousElement;
    "ombra-thumbnail": OmbraThumbnailElement;
    "ombra-thumbnails": OmbraThumbnailsElement;
    "ombra-video": OmbraVideoElement;
    "ombra-zoom": OmbraZoomElement;
    "ombra-zoom-in": OmbraZoomInElement;
    "ombra-zoom-out": OmbraZoomOutElement;
    "ombra-zoom-reset": OmbraZoomResetElement;
  }

  interface HTMLElementEventMap {
    "ombra-render": Event;
    "ombra-open-change": CustomEvent<{ open: boolean }>;
    "ombra-active-id-change": CustomEvent<{ itemId: string }>;
    "ombra-payload-change": CustomEvent<{ payload: string }>;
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
  ["ombra-caption", OmbraCaptionElement],
  ["ombra-chrome", OmbraChromeElement],
  ["ombra-counter", OmbraCounterElement],
  ["ombra-next", OmbraNextElement],
  ["ombra-previous", OmbraPreviousElement],
  ["ombra-thumbnail", OmbraThumbnailElement],
  ["ombra-thumbnails", OmbraThumbnailsElement],
  ["ombra-video", OmbraVideoElement],
  ["ombra-zoom", OmbraZoomElement],
  ["ombra-zoom-in", OmbraZoomInElement],
  ["ombra-zoom-out", OmbraZoomOutElement],
  ["ombra-zoom-reset", OmbraZoomResetElement],
] as const;

// A server has no registry, and a page can load this module twice.
if (typeof customElements !== "undefined") {
  for (const [name, element] of elements) {
    if (!customElements.get(name)) customElements.define(name, element);
  }
}

export type { CounterState } from "./ombra-counter";

export {
  OmbraBackdropElement,
  OmbraCaptionElement,
  OmbraChromeElement,
  OmbraCloseElement,
  OmbraContentElement,
  OmbraCounterElement,
  OmbraMediaElement,
  OmbraNextElement,
  OmbraPortalElement,
  OmbraPreviousElement,
  OmbraRootElement,
  OmbraSlideElement,
  OmbraSlidesElement,
  OmbraThumbnailElement,
  OmbraThumbnailsElement,
  OmbraTitleElement,
  OmbraTriggerElement,
  OmbraVideoElement,
  OmbraZoomElement,
  OmbraZoomInElement,
  OmbraZoomOutElement,
  OmbraZoomResetElement,
};
