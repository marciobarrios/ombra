<!--
@component
A video over the poster inside `OmbraMedia`. Put the poster `<img>` first: it is what the morph flies.
The video stays transparent until it plays, plays only while its slide is open and active, and pauses
on a swipe away or a close. It has the browser's own controls: a finger swipes the track and pulls to
dismiss from anywhere on the video but its seek bar, and a mouse drag stays with the controls. Leave
it out of `OmbraZoom`: a video slide does not zoom.
-->
<script lang="ts">
  import { connectionHint, loadReach, videoPreload } from "@useombra/core/load-window";
  import {
    initialVideoState,
    retriesMuted,
    videoPlayback,
    videoReducer,
  } from "@useombra/core/video-playback";
  import type { VideoAction } from "@useombra/core/video-playback";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLVideoAttributes } from "svelte/elements";

  import { useOmbraRoot, useOmbraSlide } from "./ombra-context";

  type Props = Omit<HTMLVideoAttributes, "autoplay" | "children"> & {
    /**
     * Plays the video once its slide is open and active, with sound when the browser allows it and
     * muted when it does not. Never before the open morph lands.
     */
    autoplay?: boolean;
    /** The `<source>` elements. */
    children?: Snippet;
  };

  let { autoplay = true, class: className, onplaying, children, ...props }: Props = $props();

  const context = useOmbraRoot();
  const slide = useOmbraSlide();

  let video = $state.raw(initialVideoState);

  const send = (action: VideoAction) => {
    video = videoReducer(untrack(() => video), action);
  };

  const active = $derived(context.gallery.activeId === slide());

  const playback = $derived(
    videoPlayback(slide(), context.gallery.activeId, context.gallery.phase),
  );

  // A slide with no position, or no active slide to measure from, counts as far.
  const distance = $derived.by(() => {
    const { itemIds, activeId } = context.gallery;
    const at = itemIds.indexOf(slide());
    const activeAt = activeId === null ? -1 : itemIds.indexOf(activeId);

    return at < 0 || activeAt < 0 ? Number.POSITIVE_INFINITY : at - activeAt;
  });

  /**
   * Plays with sound if the browser allows it, or else muted. `live` turns false once the slide
   * stops playing, so a refusal that arrives late never starts a muted retry.
   */
  function start(element: HTMLVideoElement, live: () => boolean) {
    // `play()` rejects with a DOMException. An AbortError is the pause a swipe away or a close asked
    // for, not a refusal. When nothing plays, the video shows so its controls can start it.
    const settle = (error: DOMException) => {
      if (live() && error.name !== "AbortError") send({ type: "playback-refused" });
    };

    element.play().catch((error: DOMException) => {
      if (!live()) return;

      if (!retriesMuted(error.name, element.muted)) {
        settle(error);

        return;
      }

      element.muted = true;
      element.play().catch(settle);
    });
  }

  /**
   * Does nothing, but a `touchstart` listener that is not passive makes Chrome settle the video's
   * `touch-action` before it scrolls. Without one it now and then cancels a vertical drag that
   * starts while the native controls show.
   */
  const awaitTouch = (element: HTMLVideoElement) => {
    const wait = () => undefined;

    element.addEventListener("touchstart", wait, { passive: false });

    return () => element.removeEventListener("touchstart", wait);
  };

  const play = (element: HTMLVideoElement) => {
    if (playback === "pause") {
      element.pause();

      return;
    }

    if (!autoplay) {
      send({ type: "slide-opened" });

      return;
    }

    let live = true;

    start(element, () => live);

    return () => {
      live = false;
    };
  };
</script>

<!-- `touch-pan-x`: a sideways swipe scrolls the track, and a vertical drag reaches the pull. The
browsers' seek bars keep their own drags. While it is transparent the video is out of the tab order,
and on a slide the track has left it takes no focus or press. -->
<!-- svelte-ignore a11y_media_has_caption -->
<video
  controls
  playsinline
  tabindex={video.shown ? undefined : -1}
  inert={!active}
  preload={videoPreload(distance, loadReach(connectionHint()))}
  {...props}
  data-slot="ombra-video"
  data-shown={video.shown ? "true" : "false"}
  class={cn(
    "absolute inset-0 h-full w-full touch-pan-x rounded-[inherit] object-contain transition-opacity duration-150 ease-out motion-reduce:transition-none data-[shown=false]:pointer-events-none data-[shown=false]:opacity-0",
    className,
  )}
  onplaying={(event) => {
    onplaying?.(event);
    send({ type: "playback-started" });
  }}
  {@attach awaitTouch}
  {@attach play}
>
  {@render children?.()}
</video>
