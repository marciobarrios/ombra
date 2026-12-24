/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { imageIn } from "@useombra/core/geometry";
import {
  initialMediaState,
  mediaReducer,
  mediaSize,
  watchImage,
} from "@useombra/core/media-status";
import type { MediaAction } from "@useombra/core/media-status";
import { cn } from "cn";
import { createMemo, createSignal, omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SlideContext } from "./ombra-context";

export type OmbraMediaProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "ref" | "style"
> & {
  /** Intrinsic width. With `height`, it reserves the box before the image loads. */
  width?: number | undefined;
  /** Intrinsic height. */
  height?: number | undefined;
  class?: string | undefined;
  children?: JSX.Element;
};

/**
 * The full-size media a morph lands on. It takes the largest box of its ratio that fits the slide.
 * Without `width` and `height`, it uses the thumbnail's size, then the image's own once it loads.
 */
export function OmbraMedia(props: OmbraMediaProps) {
  const { root, effect } = useContext(RootContext);
  const slide = useContext(SlideContext);
  const [media, setMedia] = createSignal(initialMediaState);
  let element!: HTMLDivElement;

  const measuring = () => props.width === undefined || props.height === undefined;
  const size = createMemo(() => mediaSize(props.width, props.height, media()));

  const send = (action: MediaAction) => {
    setMedia((state) => mediaReducer(state, action));
  };

  // Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-593).
  effect(
    DEPTH.media,
    () => [size()?.width, size()?.height],
    ([width, height]) => {
      element.style.setProperty("--ombra-media-ratio", `${width && height ? width / height : 1}`);
    },
  );

  effect(
    DEPTH.media,
    () => [slide(), size()?.width, size()?.height],
    ([itemId, width, height]) => {
      // A morph needs the size, so media still measuring itself is not a landing yet.
      if (width === undefined || height === undefined) return;

      return root.registerMedia({ itemId, element, width, height });
    },
  );

  effect(
    DEPTH.media,
    () => [],
    () => watchImage(element, send),
  );

  effect(
    DEPTH.media,
    () => [slide(), measuring()],
    ([itemId, unsized]) => {
      if (!unsized) return;

      const thumbnail = imageIn(root.triggerFor(itemId)?.media ?? null);

      if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
        send({
          type: "thumbnail-measured",
          width: thumbnail.naturalWidth,
          height: thumbnail.naturalHeight,
        });
      }
    },
  );

  return (
    <div
      {...omit(props, "width", "height", "class", "children")}
      ref={(node) => {
        element = node;
      }}
      data-slot="ombra-media"
      data-status={media().status}
      class={cn(
        "relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain",
        size() === null && media().status !== "error" && "opacity-0",
        measuring() && "transition-opacity duration-200 ease-out motion-reduce:transition-none",
        props.class,
      )}
    >
      {props.children}
    </div>
  );
}
