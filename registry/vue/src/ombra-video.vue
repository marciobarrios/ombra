<!--
A video over the poster inside `OmbraMedia`. Put the poster `<img>` first: it is what the morph flies.
The video stays transparent until it plays, plays only while its slide is open and active, and pauses
on a swipe away or a close. It has the browser's own controls: a finger swipes the track and pulls to
dismiss from anywhere on the video but its seek bar, and a mouse drag stays with the controls. Leave
it out of `OmbraZoom`: a video slide does not zoom. Its default slot takes the
`<source>` elements.
-->
<script setup lang="ts">
import { connectionHint, loadReach, videoPreload } from "@useombra/core/load-window";
import {
  initialVideoState,
  retriesMuted,
  videoPlayback,
  videoReducer,
} from "@useombra/core/video-playback";
import type { VideoAction } from "@useombra/core/video-playback";
import { cn } from "cn";
import { computed, normalizeClass, shallowRef, useAttrs } from "vue";

import { useEffects } from "./effects";
import { useOmbraRoot, useOmbraSlide } from "./ombra-context";

defineOptions({ inheritAttrs: false });

const { autoplay = true } = defineProps<{
  /**
   * Plays the video once its slide is open and active, with sound when the browser allows it and
   * muted when it does not. Never before the open morph lands.
   */
  autoplay?: boolean;
}>();

const attrs = useAttrs();
const context = useOmbraRoot();
const slide = useOmbraSlide();
const effect = useEffects();

const element = shallowRef<HTMLVideoElement | null>(null);
const video = shallowRef(initialVideoState);

const send = (action: VideoAction) => {
  video.value = videoReducer(video.value, action);
};

const active = computed(() => context.gallery.activeId === slide());

const playback = computed(() =>
  videoPlayback(slide(), context.gallery.activeId, context.gallery.phase),
);

// A slide with no position, or no active slide to measure from, counts as far.
const distance = computed(() => {
  const { itemIds, activeId } = context.gallery;
  const at = itemIds.indexOf(slide());
  const activeAt = activeId === null ? -1 : itemIds.indexOf(activeId);

  return at < 0 || activeAt < 0 ? Number.POSITIVE_INFINITY : at - activeAt;
});

/**
 * Plays with sound if the browser allows it, or else muted. `live` turns false once the slide
 * stops playing, so a refusal that arrives late never starts a muted retry.
 */
function start(node: HTMLVideoElement, live: () => boolean) {
  // `play()` rejects with a DOMException. An AbortError is the pause a swipe away or a close asked
  // for, not a refusal. When nothing plays, the video shows so its controls can start it.
  const settle = (error: DOMException) => {
    if (live() && error.name !== "AbortError") send({ type: "playback-refused" });
  };

  node.play().catch((error: DOMException) => {
    if (!live()) return;

    if (!retriesMuted(error.name, node.muted)) {
      settle(error);

      return;
    }

    node.muted = true;
    node.play().catch(settle);
  });
}

// Does nothing, but a `touchstart` listener that is not passive makes Chrome settle the video's
// `touch-action` before it scrolls. Without one it now and then cancels a vertical drag that starts
// while the native controls show.
const awaitTouch = () => undefined;

effect(
  () => [element.value],
  () => {
    const node = element.value;

    node?.addEventListener("touchstart", awaitTouch, { passive: false });

    return () => node?.removeEventListener("touchstart", awaitTouch);
  },
);

effect(
  () => [element.value, playback.value, autoplay],
  () => {
    const node = element.value;

    if (!node) return;

    if (playback.value === "pause") {
      node.pause();

      return;
    }

    if (!autoplay) {
      send({ type: "slide-opened" });

      return;
    }

    let live = true;

    start(node, () => live);

    return () => {
      live = false;
    };
  },
);
</script>

<!-- `touch-pan-x`: a sideways swipe scrolls the track, and a vertical drag reaches the pull. The
browsers' seek bars keep their own drags. While it is transparent the video is out of the tab order,
and on a slide the track has left it takes no focus or press. -->
<template>
  <video
    controls
    playsinline
    :tabindex="video.shown ? undefined : -1"
    :inert="!active"
    :preload="videoPreload(distance, loadReach(connectionHint()))"
    v-bind="{ ...attrs, class: undefined }"
    ref="element"
    data-slot="ombra-video"
    :data-shown="video.shown ? 'true' : 'false'"
    :class="
      cn(
        'absolute inset-0 h-full w-full touch-pan-x rounded-[inherit] object-contain transition-opacity duration-150 ease-out motion-reduce:transition-none data-[shown=false]:pointer-events-none data-[shown=false]:opacity-0',
        normalizeClass(attrs.class),
      )
    "
    @playing="send({ type: 'playback-started' })"
  >
    <slot />
  </video>
</template>
