import type { Gallery, MountedPart } from "./gallery";
import { OmbraActionElement } from "./ombra-action";
import { OmbraElement } from "./ombra-element";

/**
 * Makes its slide's media zoomable: pinch, double-tap, ctrl+wheel, trackpad pinch and the `+`, `-`
 * and `0` keys. The arrow keys pan while zoomed. A slide without it does not zoom. Wrap the
 * `<ombra-media>`: zooming scales this surface, never the media's resting box, so a morph still
 * lands where it rests.
 *
 * `max-scale` is the largest scale, relative to the fitted media. Without it, zoom stops where the
 * media shows at its natural size, and media that already fits at that size does not zoom.
 */
export class OmbraZoomElement extends OmbraElement {
  protected mount({ root }: Gallery): MountedPart {
    const maxScale = Number(this.getAttribute("max-scale"));

    this.dataset.slot = "ombra-zoom";
    // `touch-manipulation` keeps Safari's native double-tap zoom off the photo. The track still owns
    // horizontal scrolling.
    this.addClasses(
      "flex h-full min-h-0 w-full min-w-0 touch-manipulation items-center justify-center",
    );

    return {
      stop: root.registerZoom({
        itemId: this.slideItemId,
        element: this,
        maxScale: maxScale > 0 ? maxScale : undefined,
      }),
    };
  }
}

/**
 * Makes the button inside it zoom the active photo in one step. A slide with no `<ombra-zoom>`
 * disables it. Give the button text or an `aria-label`.
 */
export class OmbraZoomInElement extends OmbraActionElement {
  protected off({ zoomable }: Gallery) {
    return !zoomable;
  }

  protected press({ viewer }: Gallery) {
    viewer.zoom.zoomIn();
  }
}

/**
 * Makes the button inside it zoom the active photo out one step. A photo at its fitted size disables
 * it. Give the button text or an `aria-label`.
 */
export class OmbraZoomOutElement extends OmbraActionElement {
  protected off({ zoomable, zoomed }: Gallery) {
    return !zoomable || !zoomed;
  }

  protected press({ viewer }: Gallery) {
    viewer.zoom.zoomOut();
  }
}

/**
 * Makes the button inside it return the active photo to its fitted size, which then disables it.
 * Give the button text or an `aria-label`.
 */
export class OmbraZoomResetElement extends OmbraActionElement {
  protected off({ zoomable, zoomed }: Gallery) {
    return !zoomable || !zoomed;
  }

  protected press({ viewer }: Gallery) {
    viewer.zoom.home();
  }
}
