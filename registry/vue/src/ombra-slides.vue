<!--
The native scroll-snap track, run by the core's `createSlideTrack`. It renders the slides near view,
holds the rest of the track with spacers, and announces the slide it rests on. Its default slot
renders the slide at `index`, for `itemId`: an `OmbraSlide`.
-->
<script setup lang="ts">
import type { Cell } from "@useombra/core/live";
import {
  announcementFor,
  createSlideTrack,
  defaultAnnouncement,
  spacerWidth,
  trackReducer,
} from "@useombra/core/slide-track";
import type {
  SlideTrackController,
  TrackAction,
  TrackGallery,
  TrackSettings,
  TrackState,
} from "@useombra/core/slide-track";
import { slideRuns, slideSpan } from "@useombra/core/slide-window";
import { cn } from "cn";
import {
  computed,
  nextTick,
  normalizeClass,
  onMounted,
  onUnmounted,
  provide,
  shallowRef,
  useAttrs,
  watch,
} from "vue";
import type { VNode } from "vue";

import { useEffects } from "./effects";
import { TrackKey, registration, useOmbraRoot, useOmbraViewer } from "./ombra-context";
import { vStyleVar } from "./style-var";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Polite text for the slide the track rests on. `position` counts from 1. */
    announce?: (itemId: string, position: number, count: number) => string;
    /** How many slides on each side of the active one, and of the centred one, keep their content. */
    mountReach?: number;
  }>(),
  { announce: defaultAnnouncement, mountReach: 3 },
);

defineSlots<{ default: (props: { index: number; itemId: string }) => VNode[] }>();

const attrs = useAttrs();
const context = useOmbraRoot();
const { root } = context;
const { viewer } = useOmbraViewer();
const effect = useEffects();
let controller: SlideTrackController | null = null;

const itemIds = computed(() => context.gallery.itemIds);
const activeId = computed(() => context.gallery.activeId);
const positions = computed(() => new Map(itemIds.value.map((itemId, index) => [itemId, index])));

const track = shallowRef<TrackState>({ centredId: null, targetId: null });
const text = shallowRef(announcementFor(itemIds.value, activeId.value, props.announce));

// The open's first frame mounts only the slide the morph lands on, so the tap's frame does little
// (MAR-599). The boxes are there from the start, since a change to them moves the snap points.
const opened = shallowRef(false);

onMounted(() => {
  const opening = setTimeout(() => {
    opened.value = true;
  });

  onUnmounted(() => {
    clearTimeout(opening);
  });
});

const anchors = computed(() =>
  [activeId.value, track.value.centredId, track.value.targetId].map((itemId) =>
    itemId === null ? -1 : (positions.value.get(itemId) ?? -1),
  ),
);

type Entry = { key: string; index: number; itemId: string | null; slides: number };

// One list, so a slide keeps its element, scroll snap and image as the runs around it change.
const entries = computed(() =>
  slideRuns(anchors.value, props.mountReach, itemIds.value.length).flatMap((run): Entry[] =>
    run.kind === "spacer"
      ? [{ key: `spacer:${run.start}`, index: run.start, itemId: null, slides: run.slides }]
      : itemIds.value.slice(run.start, run.end).map((itemId, offset) => ({
          key: `slide:${itemId}`,
          index: run.start + offset,
          itemId,
          slides: 1,
        })),
  ),
);

provide(TrackKey, {
  active: (itemId) => itemId === activeId.value,
  mounted: (itemId) =>
    slideSpan(
      positions.value.get(itemId) ?? -1,
      anchors.value,
      props.mountReach,
      itemIds.value.length,
      opened.value ? props.mountReach : 0,
    ).kind === "content",
});

const behavior = (): ScrollBehavior => (context.reduced ? "auto" : "smooth");

const rested = (itemId: string | null) => {
  const next = announcementFor(itemIds.value, itemId, props.announce);

  if (next !== "") text.value = next;
};

const settingsNow = (): TrackSettings => ({
  reduced: context.reduced,
  reach: props.mountReach,
  positions: positions.value,
});

// Boxes the core reads, outside Vue's tracking.
const settings: Cell<TrackSettings> = { current: settingsNow() };
const gallery: Cell<TrackGallery> = { current: { ...root, state: context.gallery } };

watch(
  [settingsNow, () => context.gallery],
  ([nextSettings, state]) => {
    settings.current = nextSettings;
    gallery.current = { ...root, state };
  },
  { flush: "pre" },
);

const send = (action: TrackAction) => {
  track.value = trackReducer(track.value, action);
};

const element = registration((node) => {
  const mounted = createSlideTrack(node, {
    gallery,
    settings,
    hold: viewer.trackHold,
    send,
    // The slides a navigation or a scroll mounts are on the page once Vue has patched it.
    commit: async (action) => {
      send(action);
      await nextTick();
    },
    rested,
  });

  controller = mounted;

  const unregister = root.registerSlides(mounted);

  return () => {
    unregister();
    controller = null;
    mounted.destroy();
  };
});

// The root keeps the array while the order is the same.
effect(
  () => [itemIds.value],
  () => {
    controller?.reordered();
  },
);

effect(
  () => [activeId.value],
  () => {
    const itemId = activeId.value;

    controller?.snapToActive(behavior());

    // A change that does not scroll still has one announcement. A swipe waits for its rest.
    if (controller?.settled() && itemId !== null && controller.centred() === itemId) {
      rested(itemId);
    }
  },
);

const rest = () => ({ "aria-label": "Photos", ...attrs, class: undefined });
</script>

<!-- It scrolls, so it has to be in the tab order. The dialog handles the arrow keys. -->
<template>
  <div
    v-bind="rest()"
    :ref="element.bind"
    data-slot="ombra-track"
    role="region"
    aria-roledescription="carousel"
    tabindex="0"
    :class="
      cn(
        '@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current',
        normalizeClass(attrs.class),
      )
    "
  >
    <p role="status" data-slot="ombra-live" class="pointer-events-none sr-only">{{ text }}</p>
    <!-- These two let the first and last slides rest in the centre. -->
    <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]"></div>
    <template v-for="entry in entries" :key="entry.key">
      <div
        v-if="entry.itemId === null"
        v-style-var="['--ombra-spacer-width', spacerWidth(entry.slides)]"
        aria-hidden="true"
        data-slot="ombra-slide-spacer"
        :data-slides="entry.slides"
        class="w-(--ombra-spacer-width) shrink-0"
      ></div>
      <slot v-else :index="entry.index" :itemId="entry.itemId" />
    </template>
    <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]"></div>
  </div>
</template>
