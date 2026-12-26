/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { cn } from "cn";
import { omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SlideContext } from "./ombra-context";

export type OmbraZoomProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "ref" | "style"
> & {
  /**
   * The largest scale, relative to the fitted media. Without it, zoom stops where the media shows
   * at its natural size, and media that already fits at that size does not zoom.
   */
  maxScale?: number | undefined;
  class?: string | undefined;
  children?: JSX.Element;
};

/**
 * Makes its slide's media zoomable: pinch, double-tap, ctrl+wheel, trackpad pinch and the `+`, `-`
 * and `0` keys. The arrow keys pan while zoomed. A slide without it does not zoom. Wrap the
 * `OmbraMedia`: zooming scales this surface, never the media's resting box, so a morph still lands
 * where it rests.
 */
export function OmbraZoom(props: OmbraZoomProps) {
  const { root, effect } = useContext(RootContext);
  const slide = useContext(SlideContext);
  let element!: HTMLDivElement;

  effect(
    DEPTH.zoom,
    () => [slide(), props.maxScale],
    ([itemId, maxScale]) => root.registerZoom({ itemId, element, maxScale }),
  );

  // `touch-manipulation` keeps Safari's native double-tap zoom off the photo. The track still owns
  // horizontal scrolling.
  return (
    <div
      {...omit(props, "maxScale", "class", "children")}
      ref={(node) => {
        element = node;
      }}
      data-slot="ombra-zoom"
      class={cn(
        "flex h-full min-h-0 w-full min-w-0 touch-manipulation items-center justify-center",
        props.class,
      )}
    >
      {props.children}
    </div>
  );
}
