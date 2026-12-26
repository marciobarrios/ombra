import { connectionHint, loadReach, videoPreload } from "@useombra/core/load-window";
import {
  initialVideoState,
  retriesMuted,
  videoPlayback,
  videoReducer,
} from "@useombra/core/video-playback";
import type { VideoAction, VideoPlayback } from "@useombra/core/video-playback";
import { cn } from "cn";

import { setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { onChange } from "./on-change";
import { OmbraElement } from "./ombra-element";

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

/** Waits for nothing. See where it listens. */
const wait = () => undefined;

/**
 * Lays the `<video>` inside it over the poster in `<ombra-media>`. Put the poster `<img>` first: it
 * is what the morph flies. The video stays transparent until it plays, plays only while its slide is
 * open and active, and pauses on a swipe away or a close. It has the browser's own controls: a finger
 * swipes the track and pulls to dismiss from anywhere on the video but its seek bar, and a mouse drag
 * stays with the controls. Leave it out of `<ombra-zoom>`: a video slide does not zoom.
 *
 * It plays with sound when the browser allows it, and muted when it does not. `manual` leaves the
 * start to the reader.
 */
export class OmbraVideoElement extends OmbraElement {
  protected mount(gallery: Gallery): MountedPart {
    const video = this.querySelector("video");
    const itemId = this.slideItemId;
    let state = initialVideoState;

    this.addClasses("contents");

    if (!video) {
      console.warn("Ombra: <ombra-video> needs a video inside it.");

      return { stop: () => undefined };
    }

    const preload = video.getAttribute("preload");

    video.dataset.slot = "ombra-video";
    video.className = cn(
      // `touch-pan-x`: a sideways swipe scrolls the track, and a vertical drag reaches the pull. The
      // browsers' seek bars keep their own drags.
      "absolute inset-0 h-full w-full touch-pan-x rounded-[inherit] object-contain transition-opacity duration-150 ease-out motion-reduce:transition-none data-[shown=false]:pointer-events-none data-[shown=false]:opacity-0",
      video.className,
    );
    // The video would start before its slide opens.
    video.autoplay = false;
    video.controls = true;
    video.playsInline = true;

    const paintShown = () => {
      // While it is transparent the video is out of the tab order.
      setAttributes(video, {
        "data-shown": state.shown ? "true" : "false",
        tabindex: state.shown ? null : -1,
      });
    };

    const send = (action: VideoAction) => {
      state = videoReducer(state, action);
      paintShown();
    };

    const playing = () => {
      send({ type: "playback-started" });
    };

    const played = onChange((playback: VideoPlayback) => {
      if (playback === "pause") {
        video.pause();

        return undefined;
      }

      if (this.hasAttribute("manual")) {
        send({ type: "slide-opened" });

        return undefined;
      }

      let live = true;

      start(
        video,
        () => live,
        () => {
          send({ type: "playback-refused" });
        },
      );

      return () => {
        live = false;
      };
    });

    paintShown();
    video.addEventListener("playing", playing);
    // It does nothing, but a `touchstart` listener that is not passive makes Chrome settle the
    // video's `touch-action` before it scrolls. Without one it now and then cancels a vertical drag
    // that starts while the native controls show.
    video.addEventListener("touchstart", wait, { passive: false });

    return {
      paint: () => {
        const { itemIds, activeId } = gallery.state;
        const at = itemIds.indexOf(itemId);
        const activeAt = activeId === null ? -1 : itemIds.indexOf(activeId);
        // A slide with no position, or no active slide to measure from, counts as far.
        const distance = at < 0 || activeAt < 0 ? Number.POSITIVE_INFINITY : at - activeAt;

        setAttributes(video, {
          // On a slide the track has left it takes no focus or press.
          inert: activeId !== itemId,
          preload: preload ?? videoPreload(distance, loadReach(connectionHint())),
        });
      },
      committed: () => {
        const { activeId, phase } = gallery.state;

        played.set(videoPlayback(itemId, activeId, phase));
      },
      stop: () => {
        played.stop();
        video.pause();
        video.removeEventListener("playing", playing);
        video.removeEventListener("touchstart", wait);
      },
    };
  }
}
