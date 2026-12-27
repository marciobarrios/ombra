/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { connectionHint, loadReach, videoPreload } from "@useombra/core/load-window";
import {
  initialVideoState,
  retriesMuted,
  videoPlayback,
  videoReducer,
} from "@useombra/core/video-playback";
import type { VideoAction } from "@useombra/core/video-playback";
import { cn } from "cn";
import { createMemo, createSignal, omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SlideContext } from "./ombra-context";

export type OmbraVideoProps = Omit<
  JSX.IntrinsicElements["video"],
  "autoplay" | "children" | "class" | "onPlaying" | "ref" | "style"
> & {
  /**
   * Plays the video once its slide is open and active, with sound when the browser allows it and
   * muted when it does not. Defaults to true. Never before the open morph lands.
   */
  autoplay?: boolean | undefined;
  class?: string | undefined;
  onPlaying?: ((event: Event & { currentTarget: HTMLVideoElement }) => void) | undefined;
  /** Called with the element, to control playback. */
  ref?: ((element: HTMLVideoElement) => void) | undefined;
  /** The `<source>` elements. */
  children?: JSX.Element;
};

/**
 * Plays with sound if the browser allows it, or else muted. `live` turns false once the slide stops
 * playing, so a refusal that arrives late never starts a muted retry. `refused` hears that nothing
 * plays.
 */
function start(video: HTMLVideoElement, live: () => boolean, refused: () => void) {
  // `play()` rejects with a DOMException. An AbortError is the pause a swipe away or a close asked
  // for, not a refusal.
  const settle = (error: DOMException) => {
    if (live() && error.name !== "AbortError") refused();
  };

  video.play().catch((error: DOMException) => {
    if (!live()) return;

    if (!retriesMuted(error.name, video.muted)) {
      settle(error);

      return;
    }

    video.muted = true;
    video.play().catch(settle);
  });
}

/**
 * Does nothing, but a `touchstart` listener that is not passive makes Chrome settle the video's
 * `touch-action` before it scrolls. Without one it now and then cancels a vertical drag that starts
 * while the native controls show.
 */
const awaitTouch = () => undefined;

/**
 * A video over the poster inside `OmbraMedia`. Put the poster `<img>` first: it is what the morph
 * flies. The video stays transparent until it plays, plays only while its slide is open and active,
 * and pauses on a swipe away or a close. It has the browser's own controls: a finger swipes the track
 * and pulls to dismiss from anywhere on the video but its seek bar, and a mouse drag stays with the
 * controls. Leave it out of `OmbraZoom`: a video slide does not zoom.
 */
export function OmbraVideo(props: OmbraVideoProps) {
  const context = useContext(RootContext);
  const slide = useContext(SlideContext);
  const [video, setVideo] = createSignal(initialVideoState);
  let element!: HTMLVideoElement;

  const send = (action: VideoAction) => {
    setVideo((state) => videoReducer(state, action));
  };

  const active = createMemo(() => context.gallery.activeId === slide());

  const playback = createMemo(() =>
    videoPlayback(slide(), context.gallery.activeId, context.gallery.phase),
  );

  // A slide with no position, or no active slide to measure from, counts as far.
  const distance = createMemo(() => {
    const { itemIds, activeId } = context.gallery;
    const at = itemIds.indexOf(slide());
    const activeAt = activeId === null ? -1 : itemIds.indexOf(activeId);

    return at < 0 || activeAt < 0 ? Number.POSITIVE_INFINITY : at - activeAt;
  });

  context.effect(
    DEPTH.video,
    () => [],
    () => {
      element.addEventListener("touchstart", awaitTouch, { passive: false });

      return () => {
        element.removeEventListener("touchstart", awaitTouch);
      };
    },
  );

  context.effect(
    DEPTH.video,
    () => [playback(), props.autoplay ?? true],
    ([asked, autoplay]) => {
      if (asked === "pause") {
        element.pause();

        return;
      }

      if (!autoplay) {
        send({ type: "slide-opened" });

        return;
      }

      let live = true;

      // When nothing plays, the video shows so its controls can start it.
      start(
        element,
        () => live,
        () => {
          send({ type: "playback-refused" });
        },
      );

      return () => {
        live = false;
      };
    },
  );

  // `touch-pan-x`: a sideways swipe scrolls the track, and a vertical drag reaches the pull. The
  // browsers' seek bars keep their own drags. While it is transparent the video is out of the tab
  // order, and on a slide the track has left it takes no focus or press.
  return (
    <video
      controls
      playsinline
      tabindex={video().shown ? undefined : -1}
      inert={!active()}
      preload={videoPreload(distance(), loadReach(connectionHint()))}
      {...omit(props, "autoplay", "class", "onPlaying", "ref", "children")}
      ref={(node) => {
        element = node;
        props.ref?.(node);
      }}
      data-slot="ombra-video"
      data-shown={video().shown ? "true" : "false"}
      class={cn(
        "absolute inset-0 h-full w-full touch-pan-x rounded-[inherit] object-contain transition-opacity duration-150 ease-out motion-reduce:transition-none data-[shown=false]:pointer-events-none data-[shown=false]:opacity-0",
        props.class,
      )}
      onPlaying={(event) => {
        props.onPlaying?.(event);
        send({ type: "playback-started" });
      }}
    >
      {props.children}
    </video>
  );
}
