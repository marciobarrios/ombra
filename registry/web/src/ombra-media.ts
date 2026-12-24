import { imageIn } from "@useombra/core/geometry";
import {
  initialMediaState,
  mediaReducer,
  mediaSize,
  watchImage,
} from "@useombra/core/media-status";
import type { MediaAction } from "@useombra/core/media-status";

import type { Gallery, MountedPart } from "./gallery";
import { onChange } from "./on-change";
import { OmbraElement } from "./ombra-element";

/**
 * The full-size media a morph lands on. It takes the largest box of its ratio that fits the slide.
 * `width` and `height` are the media's own, and reserve the box before the image loads. Without
 * them, it uses the thumbnail's size, then the image's own once it loads.
 */
export class OmbraMediaElement extends OmbraElement {
  protected mount({ root }: Gallery): MountedPart {
    const itemId = this.closest("ombra-slide")?.getAttribute("item-id") ?? "";
    const width = this.#pixels("width");
    const height = this.#pixels("height");
    const measuring = width === undefined || height === undefined;
    let state = initialMediaState;

    this.dataset.slot = "ombra-media";
    this.addClasses(
      `relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain ${measuring ? "transition-opacity duration-200 ease-out motion-reduce:transition-none" : ""}`,
    );

    const sized = onChange((boxWidth: number | undefined, boxHeight: number | undefined) => {
      const known = boxWidth !== undefined && boxHeight !== undefined;

      // Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-593).
      this.style.setProperty("--ombra-media-ratio", `${known ? boxWidth / boxHeight : 1}`);

      // A morph needs the size, so media still measuring itself is not a landing yet.
      return known
        ? root.registerMedia({ itemId, element: this, width: boxWidth, height: boxHeight })
        : undefined;
    });

    const paint = () => {
      const size = mediaSize(width, height, state);

      this.dataset.status = state.status;
      this.classList.toggle("opacity-0", size === null && state.status !== "error");
      sized.set(size?.width, size?.height);
    };

    const send = (action: MediaAction) => {
      state = mediaReducer(state, action);
      paint();
    };

    paint();

    if (measuring) {
      const thumbnail = imageIn(root.triggerFor(itemId)?.media ?? null);

      if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
        send({
          type: "thumbnail-measured",
          width: thumbnail.naturalWidth,
          height: thumbnail.naturalHeight,
        });
      }
    }

    const unwatch = watchImage(this, send);

    return {
      stop: () => {
        unwatch();
        sized.stop();
      },
    };
  }

  #pixels(name: "width" | "height"): number | undefined {
    const value = Number(this.getAttribute(name));

    return value > 0 ? value : undefined;
  }
}
