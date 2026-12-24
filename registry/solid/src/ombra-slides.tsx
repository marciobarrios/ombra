/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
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
  TrackSettings,
  TrackState,
} from "@useombra/core/slide-track";
import { slideRuns, slideSpan } from "@useombra/core/slide-window";
import { cn } from "cn";
import {
  For,
  createEffect,
  createMemo,
  createSignal,
  flush,
  omit,
  onSettled,
  useContext,
} from "solid-js";
import type { Accessor } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, TrackContext, ViewerContext } from "./ombra-context";

export type OmbraSlidesProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "ref" | "style"
> & {
  /** Renders the slide at an index, for an item: an `OmbraSlide`. */
  children: (index: Accessor<number>, itemId: string) => JSX.Element;
  /** Polite text for the slide the track rests on. `position` counts from 1. */
  announce?: (itemId: string, position: number, count: number) => string;
  /** How many slides on each side of the active one, and of the centred one, keep their content. */
  mountReach?: number;
  class?: string | undefined;
};

const SPACER = "spacer:";
const SLIDE = "slide:";

/** Holds the place of a run of slides too far away to render. */
function Spacer(props: { slides: number }) {
  let element!: HTMLDivElement;

  // Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-85).
  const size = (slides: number) => {
    element.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
  };

  createEffect(() => props.slides, size);

  return (
    <div
      ref={(node) => {
        element = node;
        // Before it enters the page: a spacer with no width yet would shorten the track, and a
        // layout then moves the scroll position.
        size(props.slides);
      }}
      aria-hidden="true"
      data-slot="ombra-slide-spacer"
      data-slides={props.slides}
      class="w-(--ombra-spacer-width) shrink-0"
    />
  );
}

/**
 * The native scroll-snap track, run by the core's `createSlideTrack`. It renders the slides near
 * view, holds the rest of the track with spacers, and announces the slide it rests on.
 */
export function OmbraSlides(props: OmbraSlidesProps) {
  const context = useContext(RootContext);
  const { root, effect } = context;
  const { viewer } = useContext(ViewerContext);
  let element!: HTMLDivElement;
  let controller: SlideTrackController | null = null;

  const itemIds = createMemo(() => context.gallery.itemIds);
  const activeId = createMemo(() => context.gallery.activeId);
  const positions = createMemo(() => new Map(itemIds().map((itemId, index) => [itemId, index])));
  const reach = () => props.mountReach ?? 3;

  const textFor = (itemId: string | null) =>
    announcementFor(itemIds(), itemId, props.announce ?? defaultAnnouncement);

  const [track, setTrack] = createSignal<TrackState>({ centredId: null, targetId: null });
  const [text, setText] = createSignal("");

  // The open's first frame mounts only the slide the morph lands on, so the tap's frame does little
  // (MAR-599). The boxes are there from the start, since a change to them moves the snap points.
  const [opened, setOpened] = createSignal(false);

  onSettled(() => {
    const opening = setTimeout(() => {
      setOpened(true);
    });

    return () => {
      clearTimeout(opening);
    };
  });

  const anchors = createMemo(() =>
    [activeId(), track().centredId, track().targetId].map((itemId) =>
      itemId === null ? -1 : (positions().get(itemId) ?? -1),
    ),
  );

  // One list, so a slide keeps its element, scroll snap and image as the runs around it change. A
  // run is keyed by where it starts, and a slide by its item, each with a prefix that tells them apart.
  const entries = createMemo(() =>
    slideRuns(anchors(), reach(), itemIds().length).flatMap((run) =>
      run.kind === "spacer"
        ? [`${SPACER}${run.start}`]
        : itemIds()
            .slice(run.start, run.end)
            .map((itemId) => `${SLIDE}${itemId}`),
    ),
  );

  const spacers = createMemo(
    () =>
      new Map<string, number>(
        slideRuns(anchors(), reach(), itemIds().length).flatMap((run) =>
          run.kind === "spacer" ? [[`${SPACER}${run.start}`, run.slides] as const] : [],
        ),
      ),
  );

  const settings = createMemo<TrackSettings>(() => ({
    reduced: context.reduced,
    reach: reach(),
    positions: positions(),
  }));

  const send = (action: TrackAction) => {
    setTrack((state) => trackReducer(state, action));
  };

  const rested = (itemId: string | null) => {
    const next = textFor(itemId);

    if (next !== "") setText(next);
  };

  effect(
    DEPTH.slides,
    () => [],
    () => {
      const mounted = createSlideTrack(element, {
        gallery: {
          current: {
            ...root,
            get state() {
              return context.gallery;
            },
          },
        },
        settings: {
          get current() {
            return settings();
          },
        },
        hold: viewer.trackHold,
        send,
        commit: (action) => {
          flush(() => {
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
    },
  );

  // The root keeps the array while the order is the same.
  effect(
    DEPTH.slides,
    () => [itemIds()],
    () => {
      controller?.reordered();
    },
  );

  effect(
    DEPTH.slides,
    () => [activeId()],
    ([itemId]) => {
      controller?.snapToActive(settings().reduced ? "auto" : "smooth");

      // A change that does not scroll still has one announcement. A swipe waits for its rest.
      if (controller?.settled() && itemId !== null && controller.centred() === itemId) {
        rested(itemId);
      }
    },
  );

  // It scrolls, so it has to be in the tab order. The dialog handles the arrow keys.
  return (
    <TrackContext
      value={{
        active: (itemId) => itemId === activeId(),
        mounted: (itemId) =>
          slideSpan(
            positions().get(itemId) ?? -1,
            anchors(),
            reach(),
            itemIds().length,
            opened() ? reach() : 0,
          ).kind === "content",
      }}
    >
      <div
        aria-label="Photos"
        {...omit(props, "children", "announce", "mountReach", "class")}
        ref={(node) => {
          element = node;
        }}
        data-slot="ombra-track"
        role="region"
        aria-roledescription="carousel"
        tabindex="0"
        class={cn(
          "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
          props.class,
        )}
      >
        <p role="status" data-slot="ombra-live" class="pointer-events-none sr-only">
          {text()}
        </p>
        {/* These two let the first and last slides rest in the centre. */}
        <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]" />
        <For each={entries()}>
          {(entry) => {
            if (entry.startsWith(SPACER)) return <Spacer slides={spacers().get(entry) ?? 1} />;

            const itemId = entry.slice(SLIDE.length);

            return props.children(() => positions().get(itemId) ?? 0, itemId);
          }}
        </For>
        <div aria-hidden="true" class="shrink-0 basis-[max(0px,calc(7cqi-1rem))]" />
      </div>
    </TrackContext>
  );
}
