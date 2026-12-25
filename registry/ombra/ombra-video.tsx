"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import { useCallback, useEffect, useRef } from "react";

import { connectionHint, loadReach, videoPreload } from "@useombra/core/load-window";
import {
  initialVideoState,
  retriesMuted,
  videoPlayback,
  videoReducer,
} from "@useombra/core/video-playback";

import { useOmbraRoot } from "./ombra-root";
import { useSlideItem } from "./ombra-slides";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

export type OmbraVideoProps = Omit<useRender.ComponentProps<"video">, "autoPlay"> & {
  /**
   * Plays the video once its slide is open and active, with sound when the browser allows it
   * and muted when it does not. Defaults to true. Never before the open morph lands.
   */
  autoPlay?: boolean;
};

/**
 * Plays `video`, with sound if the browser allows it, or else muted. `live` turns false once
 * the slide stops playing, so a refusal that arrives late never starts a muted retry. When
 * nothing plays, `refused` shows the controls so the person can start it.
 */
function startPlayback(video: HTMLVideoElement, live: () => boolean, refused: () => void) {
  // `play()` rejects with a DOMException: NotAllowedError, AbortError or NotSupportedError.
  // AbortError is the pause a swipe away or a close asked for, not a refusal.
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
 * `touch-action` before it scrolls. Without one it now and then cancels a vertical drag that
 * starts while the native controls show.
 */
const awaitTouch = () => undefined;

/**
 * A video in a slide, drawn over the poster inside `OmbraMedia`. Put the poster `<img>` first:
 * it is what the morph flies, so every engine opens and closes the item as it would a photo.
 * The video stays transparent until it plays, plays only while its slide is open and active,
 * and pauses on a swipe away or a close. The FLIP close dissolves its current frame into the
 * poster on the way back to the thumbnail.
 *
 * It renders the browser's own controls. A finger swipes the track and pulls to dismiss from
 * anywhere on the video but its seek bar. A mouse drag stays with the controls.
 * Leave it out of `OmbraZoom`: a video slide does not zoom.
 *
 * Its `preload` hint asks the active video to buffer, a neighbour within the viewer's load
 * reach for its metadata only, and one further away for nothing until a swipe brings it close.
 */
export function OmbraVideo({ autoPlay = true, ref, className, render, ...props }: OmbraVideoProps) {
  const itemId = useSlideItem("OmbraVideo");
  const { state } = useOmbraRoot();
  const playback = videoPlayback(itemId, state.activeId, state.phase);
  const active = state.activeId === itemId;
  const at = state.itemIds.indexOf(itemId);
  const activeAt = state.activeId === null ? -1 : state.itemIds.indexOf(state.activeId);
  // A slide with no position, or no active slide to measure from, counts as far.
  const distance = at < 0 || activeAt < 0 ? Number.POSITIVE_INFINITY : at - activeAt;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [{ shown }, send] = useReducerWithBailout(videoReducer, initialVideoState);

  const listen = useCallback(
    (element: HTMLVideoElement | null) => {
      videoRef.current = element;

      if (!element) return;

      const started = () => send({ type: "playback-started" });

      element.addEventListener("playing", started);
      element.addEventListener("touchstart", awaitTouch, { passive: false });

      return () => {
        element.removeEventListener("playing", started);
        element.removeEventListener("touchstart", awaitTouch);
        videoRef.current = null;
      };
    },
    [send],
  );

  useEffect(() => {
    const video = videoRef.current;

    if (!video) return;

    if (playback === "pause") {
      video.pause();

      return;
    }

    if (!autoPlay) {
      send({ type: "slide-opened" });

      return;
    }

    let live = true;

    startPlayback(
      video,
      () => live,
      () => send({ type: "playback-refused" }),
    );

    return () => {
      live = false;
    };
  }, [playback, autoPlay, send]);

  return useRender({
    render,
    defaultTagName: "video",
    ref: [listen, ref ?? null],
    props: {
      "data-slot": "ombra-video",
      "data-shown": shown ? "true" : "false",
      controls: true,
      playsInline: true,
      // Out of the tab order while it is still transparent over the poster.
      tabIndex: shown ? undefined : -1,
      // A slide the track has left is hidden from assistive technology, so its controls
      // must not take focus or a press either.
      inert: !active,
      // The active slide buffers during the morph, so playback can start as it lands. A
      // neighbour fetches only its metadata, and a slide further away nothing.
      preload: videoPreload(distance, loadReach(connectionHint())),
      ...props,
      className: cn(
        // `touch-pan-x`: a sideways swipe scrolls the track, and a vertical drag reaches the pull.
        // The browsers' seek bars keep their own drags.
        "absolute inset-0 h-full w-full touch-pan-x rounded-[inherit] object-contain transition-opacity duration-150 ease-out motion-reduce:transition-none data-[shown=false]:pointer-events-none data-[shown=false]:opacity-0",
        className,
      ),
    },
  });
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
