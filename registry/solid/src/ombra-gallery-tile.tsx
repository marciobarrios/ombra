/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { formatDuration } from "@useombra/core/video-playback";
import { cn } from "cn";
import { Show, omit } from "solid-js";

import { createElementSignal } from "./ombra-context";
import { OmbraPlayMark } from "./ombra-icon";
import { OmbraTrigger } from "./ombra-trigger";
import type { OmbraTriggerProps } from "./ombra-trigger";

export type OmbraGalleryTileProps = Omit<
  OmbraTriggerProps,
  "aria-label" | "children" | "class" | "itemId"
> & {
  /** The photo the tile shows and opens. */
  item: OmbraGalleryItem;
  /** The thumbnail's `sizes`, for the tile's width in the layout. */
  sizes?: string;
  "aria-label"?: string | undefined;
  class?: string | undefined;
  /** Drawn over the photo, such as an overflow count. */
  children?: JSX.Element;
};

/**
 * One trigger: a button holding the item's cover-cropped thumbnail, named by its `alt`. A video
 * item's tile adds a play badge, and its `duration` in a corner when it has one, and says it
 * plays the video and, with the same text, for how long.
 */
export function OmbraGalleryTile(props: OmbraGalleryTileProps) {
  // A video's poster and badge share a box, so the morph hides both while it flies.
  const [poster, setPoster] = createElementSignal();

  const clock = () =>
    props.item.video && props.item.duration !== undefined
      ? formatDuration(props.item.duration)
      : null;

  // The visible duration is part of the name, even a caller's, so a voice command that reads
  // it still works.
  const name = () => {
    const base =
      props["aria-label"] ?? (props.item.video ? `Play video: ${props.item.alt}` : undefined);

    return clock() && base ? `${base}, ${clock()}` : base;
  };

  const thumbnail = () => (
    <img
      sizes={props.sizes ?? "(min-width: 768px) 30vw, 50vw"}
      srcset={props.item.srcSet}
      src={props.item.thumbSrc}
      alt={props.item.alt}
      width={props.item.width}
      height={props.item.height}
      class="h-full w-full rounded-[inherit] object-cover"
    />
  );

  return (
    <OmbraTrigger
      {...omit(props, "item", "sizes", "mediaRef", "aria-label", "class", "children")}
      aria-label={name()}
      mediaRef={props.mediaRef ?? (props.item.video ? poster() : null)}
      itemId={props.item.id}
      class={cn(
        "group/tile relative block min-w-0 overflow-hidden rounded-[6px] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        props.class,
      )}
    >
      <Show when={props.item.video} fallback={thumbnail()}>
        <span ref={setPoster} class="block h-full w-full rounded-[inherit]">
          {thumbnail()}
          {/* Where a pointer can hover, the badge fades and grows in on hover and on keyboard
              focus. On touch it always shows, so the tile still reads as a video. Reduced motion
              keeps the fade only. */}
          <span
            data-slot="ombra-play-badge"
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span class="flex size-11 scale-90 items-center justify-center rounded-full bg-white/90 text-neutral-900 opacity-0 shadow-[0_4px_12px_rgb(0_0_0/0.25)] ring-1 ring-black/5 backdrop-blur-md transition-[opacity,scale] duration-200 ease-out group-hover/tile:scale-100 group-hover/tile:opacity-100 group-focus-visible/tile:scale-100 group-focus-visible/tile:opacity-100 motion-reduce:scale-100 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100">
              <OmbraPlayMark class="size-6" />
            </span>
          </span>
          <Show when={clock()}>
            <span
              data-slot="ombra-video-duration"
              class="pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-white tabular-nums backdrop-blur-sm"
            >
              {clock()}
            </span>
          </Show>
        </span>
      </Show>
      {props.children}
    </OmbraTrigger>
  );
}
