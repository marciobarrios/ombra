/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { cn } from "cn";
import { Show, omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SlideContext, TrackContext } from "./ombra-context";

export type OmbraSlideProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "ref" | "style"
> & {
  /** The item this slide shows: the trigger's `itemId`, not a position. */
  itemId: string;
  class?: string | undefined;
  children?: JSX.Element;
};

/**
 * One item's snap box. It keeps its size while a photo is pulled, so the track never snaps under a
 * gesture. Never transform it: browsers take snap positions from the transformed box.
 */
export function OmbraSlide(props: OmbraSlideProps) {
  const { root, effect } = useContext(RootContext);
  const track = useContext(TrackContext);
  let element!: HTMLDivElement;

  effect(
    DEPTH.slide,
    () => [props.itemId],
    ([itemId]) => root.registerSlide({ itemId, element }),
  );

  // Peeking neighbours stay on screen. Only the active slide is exposed.
  return (
    <SlideContext value={() => props.itemId}>
      <div
        role="group"
        aria-roledescription="slide"
        {...omit(props, "itemId", "class", "children")}
        ref={(node) => {
          element = node;
        }}
        data-slot="ombra-slide"
        data-active={track.active(props.itemId) ? "true" : "false"}
        aria-hidden={track.active(props.itemId) ? undefined : "true"}
        class={cn(
          "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1 transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0",
          props.class,
        )}
      >
        <Show when={track.mounted(props.itemId)}>{props.children}</Show>
      </div>
    </SlideContext>
  );
}
