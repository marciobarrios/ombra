<!--
@component
The native scroll-snap track, run by the core's `createSlideTrack`. It renders the slides near view,
holds the rest of the track with spacers, and announces the slide it rests on.
-->
<script lang="ts">
  import type { Cell } from "@ombra/core/live";
  import {
    announcementFor,
    createSlideTrack,
    defaultAnnouncement,
    spacerWidth,
    trackReducer,
  } from "@ombra/core/slide-track";
  import type {
    SlideTrackController,
    TrackAction,
    TrackGallery,
    TrackSettings,
    TrackState,
  } from "@ombra/core/slide-track";
  import { slideRuns, slideSpan } from "@ombra/core/slide-window";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { flushSync, untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { setOmbraTrack, useOmbraRoot, useOmbraViewer } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /** Renders the slide at an index, for an item: an `OmbraSlide`. */
    children: Snippet<[index: number, itemId: string]>;
    /** Polite text for the slide the track rests on. `position` counts from 1. */
    announce?: (itemId: string, position: number, count: number) => string;
    /** How many slides on each side of the active one, and of the centred one, keep their content. */
    mountReach?: number;
  };

  let {
    children,
    announce = defaultAnnouncement,
    mountReach = 3,
    class: className,
    ...props
  }: Props = $props();

  const context = useOmbraRoot();
  const { root } = context;
  const { viewer } = useOmbraViewer();
  let controller: SlideTrackController | null = null;

  const itemIds = $derived(context.gallery.itemIds);
  const activeId = $derived(context.gallery.activeId);
  const positions = $derived(new Map(itemIds.map((itemId, index) => [itemId, index])));

  let track = $state.raw<TrackState>({ centredId: null, targetId: null });
  let text = $state(untrack(() => announcementFor(itemIds, activeId, announce)));

  // The open's first frame mounts only the slide the morph lands on, so the tap's frame does little
  // (MAR-599). The boxes are there from the start, since a change to them moves the snap points.
  let opened = $state(false);

  $effect(() => {
    const opening = setTimeout(() => {
      opened = true;
    });

    return () => {
      clearTimeout(opening);
    };
  });

  const anchors = $derived(
    [activeId, track.centredId, track.targetId].map((itemId) =>
      itemId === null ? -1 : (positions.get(itemId) ?? -1),
    ),
  );

  type Entry = { key: string; index: number; itemId: string | null; slides: number };

  // One list, so a slide keeps its element, scroll snap and image as the runs around it change.
  const entries = $derived(
    slideRuns(anchors, mountReach, itemIds.length).flatMap((run): Entry[] =>
      run.kind === "spacer"
        ? [{ key: `spacer:${run.start}`, index: run.start, itemId: null, slides: run.slides }]
        : itemIds.slice(run.start, run.end).map((itemId, offset) => ({
            key: `slide:${itemId}`,
            index: run.start + offset,
            itemId,
            slides: 1,
          })),
    ),
  );

  setOmbraTrack({
    active: (itemId) => itemId === activeId,
    mounted: (itemId) =>
      slideSpan(
        positions.get(itemId) ?? -1,
        anchors,
        mountReach,
        itemIds.length,
        opened ? mountReach : 0,
      ).kind === "content",
  });

  const behavior = (): ScrollBehavior => (context.reduced ? "auto" : "smooth");

  const rested = (itemId: string | null) => {
    const next = untrack(() => announcementFor(itemIds, itemId, announce));

    if (next !== "") text = next;
  };

  const settingsNow = (): TrackSettings => ({
    reduced: context.reduced,
    reach: mountReach,
    positions,
  });

  // Boxes the core reads, outside Svelte's tracking.
  const settings: Cell<TrackSettings> = { current: untrack(settingsNow) };

  const gallery: Cell<TrackGallery> = {
    current: { ...root, state: untrack(() => context.gallery) },
  };

  $effect.pre(() => {
    settings.current = settingsNow();
    gallery.current = { ...root, state: context.gallery };
  });

  const send = (action: TrackAction) => {
    track = trackReducer(untrack(() => track), action);
  };

  const bind = (node: HTMLElement) =>
    untrack(() => {
      const mounted = createSlideTrack(node, {
        gallery,
        settings,
        hold: viewer.trackHold,
        send,
        commit: (action) => {
          flushSync(() => {
            send(action);
          });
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

  // By content: a new array with the same IDs moves nothing.
  const order = $derived(itemIds.join("\n"));

  $effect(() => {
    void order;
    untrack(() => controller?.reordered());
  });

  $effect(() => {
    const itemId = activeId;

    untrack(() => {
      controller?.snapToActive(behavior());

      // A change that does not scroll still has one announcement. A swipe waits for its rest.
      if (controller?.settled() && itemId !== null && controller.centred() === itemId) {
        rested(itemId);
      }
    });
  });
</script>

<!-- It scrolls, so it has to be in the tab order. The dialog handles the arrow keys. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  aria-label="Photos"
  {...props}
  data-slot="ombra-track"
  role="region"
  aria-roledescription="carousel"
  tabindex="0"
  class={cn(
    "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
    className,
  )}
  {@attach bind}
>
  <p role="status" data-slot="ombra-live" class="pointer-events-none sr-only">{text}</p>
  <!-- These two let the first and last slides rest in the centre. -->
  <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]"></div>
  {#each entries as { key, index, itemId, slides } (key)}
    {#if itemId === null}
      <!-- Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-85). -->
      <div
        aria-hidden="true"
        data-slot="ombra-slide-spacer"
        data-slides={slides}
        class="w-(--ombra-spacer-width) shrink-0"
        {@attach (node) => {
          node.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
        }}
      ></div>
    {:else}
      {@render children(index, itemId)}
    {/if}
  {/each}
  <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]"></div>
</div>
