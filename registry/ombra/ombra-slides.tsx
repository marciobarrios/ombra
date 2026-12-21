"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useDeferredValue,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";

import { imageIn } from "@ombra/core/geometry";
import { initialMediaState, mediaReducer, mediaSize, showsStandIn } from "@ombra/core/media-status";
import {
  announcementFor,
  createSlideTrack,
  defaultAnnouncement,
  spacerWidth,
  trackReducer,
} from "@ombra/core/slide-track";
import type { SlideTrackController } from "@ombra/core/slide-track";
import { slideRuns, slideSpan } from "@ombra/core/slide-window";

import { useOmbraRoot } from "./ombra-root";
import type { OmbraRootContextValue } from "./ombra-root";
import { useReducedMotion } from "./use-reduced-motion";
import { useReducerWithBailout } from "./use-reducer-with-bailout";

/** Renders the slide at `index` in the root's order, for item `itemId`: an `OmbraSlide`. */
export type OmbraSlideRenderer = (index: number, itemId: string) => ReactNode;

export type OmbraSlidesProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  /**
   * The slides: `OmbraSlide` elements, one per item, or a function that renders the slide for
   * one item from its index and ID. The track calls the function only for the slides near
   * view, and holds the rest of the track with spacers, so a large collection is never mapped
   * to slide elements. A slide it already rendered is reused while its index and the function
   * stay the same, so pass a stable function (`useCallback`) to keep a swipe from re-rendering
   * the slides that stay in the window.
   */
  children?: ReactNode | OmbraSlideRenderer;
  /**
   * Polite text for the slide the track has rested on. `position` is one-based.
   * Without it, the announcement is `Image N of M`.
   */
  announce?: (itemId: string, position: number, count: number) => string;
  /**
   * How many slides on each side of the active one, and of the one the track is centred on,
   * keep their content mounted. One more slide on each side keeps an empty box, and slides
   * further away are not rendered: spacers of the same length hold their place, so scrolling
   * and snapping are unchanged. Defaults to 3. The viewer's first frame mounts only the active
   * slide's content, and the rest of the reach mounts in the render right after. A slide
   * mounts a few positions before it scrolls into view, so its media should show something
   * cheap at once, such as a thumbnail; without one, pass `Infinity` to mount every slide.
   */
  mountReach?: number;
};

export type OmbraSlideProps = useRender.ComponentProps<"div"> & {
  /** The item this slide shows. It matches the trigger's `itemId`, not a position. */
  itemId: string;
};

export type OmbraMediaProps = useRender.ComponentProps<"div"> & {
  /**
   * Intrinsic width of the media, in any unit that shares a ratio with `height`. Give both
   * to reserve the box before the image loads; without them, the trigger thumbnail's natural
   * size is used until the image loads, then the image's.
   */
  width?: number | undefined;
  /** Intrinsic height of the media. */
  height?: number | undefined;
};

const SlideContext = createContext<string | null>(null);

type SlideWindow = {
  reach: number;
  /** How far content mounts, up to `reach`; the boxes and spacers always follow `reach`. */
  contentReach: number;
  /** Each item's position in the root's order. */
  positions: ReadonlyMap<string, number>;
  /** The positions of the active item, the centred slide and a navigation's destination, or -1. */
  anchors: readonly number[];
  activeId: string | null;
};

/**
 * What each slide in the track reads. Slides subscribe to their own span and active flag rather
 * than to the root's state, so a change re-renders only the slides it changes, not thousands.
 */
type SlideTrack = {
  registerSlide: OmbraRootContextValue["registerSlide"];
  subscribe: (listener: () => void) => () => void;
  /** `content`, `box`, `none`, or `spacer:N` for the first slide of a run of N far slides. */
  span: (itemId: string) => string;
  active: (itemId: string) => boolean;
};

const SlideTrackContext = createContext<SlideTrack | null>(null);

/**
 * Far from view, a run of slides is one spacer of the same length, so a large gallery holds
 * only a few slide elements and the track keeps its scroll extent (MAR-580). The length goes
 * through CSSOM, which a strict style CSP allows, not a `style` prop (MAR-85).
 */
function FarSlides({ slides }: { slides: number }) {
  return (
    <div
      ref={(node) => {
        node?.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
      }}
      aria-hidden="true"
      data-slot="ombra-slide-spacer"
      data-slides={slides}
      className="w-(--ombra-spacer-width) shrink-0"
    />
  );
}

/** A slide the track rendered from its index, kept while its index and renderer stay the same. */
type RenderedSlide = { index: number; render: OmbraSlideRenderer; node: ReactNode };

/** The window's slides and spacers, and the slides rendered for them, to reuse next render. */
type WindowedSlides = { slides: ReactNode[]; rendered: Map<string, RenderedSlide> };

/** The item of the `OmbraSlide` a part is rendered in. Throws outside a slide. */
export function useSlideItem(part: string): string {
  const itemId = useContext(SlideContext);

  if (itemId === null) throw new Error(`<${part}> must be rendered inside <OmbraSlide>.`);

  return itemId;
}

/** The spacers let the first and last slides rest in the centre. */
const SPACER = "shrink-0 basis-[max(0px,calc(7cqi-1rem))]";

type LiveState = { text: string };

type LiveAction = { type: "announced"; text: string };

function liveReducer(state: LiveState, action: LiveAction): LiveState {
  if (action.text === "" || action.text === state.text) return state;

  return { text: action.text };
}

/**
 * The window's slides, from a renderer, and one spacer per run of far slides, in track order and
 * flat, so a slide keeps its key's place as the runs around it change. Each slide still reads its
 * own span, so one just outside the content reach keeps only its box. A slide rendered last time
 * at the same index by the same renderer is the same element, which React skips.
 */
function windowedSlides(
  render: OmbraSlideRenderer,
  anchors: readonly number[],
  reach: number,
  itemIds: readonly string[],
  kept: ReadonlyMap<string, RenderedSlide>,
): WindowedSlides {
  const rendered = new Map<string, RenderedSlide>();

  const slides = slideRuns(anchors, reach, itemIds.length).flatMap((run) => {
    if (run.kind === "spacer")
      return [<FarSlides key={`spacer:${run.start}`} slides={run.slides} />];

    return itemIds.slice(run.start, run.end).map((itemId, offset) => {
      const index = run.start + offset;
      const last = kept.get(itemId);

      const slide =
        last?.index === index && last.render === render
          ? last
          : { index, render, node: render(index, itemId) };

      rendered.set(itemId, slide);

      return <Fragment key={`slide:${itemId}`}>{slide.node}</Fragment>;
    });
  });

  return { slides, rendered };
}

/**
 * The native scroll-snap track, run by the core's `createSlideTrack`. This renders its slides,
 * mounts the ones near view, and announces the one it rests on.
 */
export function OmbraSlides({
  ref,
  className,
  render,
  children,
  announce,
  mountReach = 3,
  ...props
}: OmbraSlidesProps) {
  const root = useOmbraRoot();
  const reduced = useReducedMotion();
  const { activeId, itemIds } = root.state;

  const positions = useMemo(
    () => new Map(itemIds.map((itemId, index) => [itemId, index])),
    [itemIds],
  );

  const settings = { reduced, reach: mountReach, positions };
  const say = announce ?? defaultAnnouncement;
  const rootRef = useRef(root);
  const settingsRef = useRef(settings);
  const sayRef = useRef(say);
  const trackRef = useRef<SlideTrackController | null>(null);

  const [{ text }, sendLive] = useReducerWithBailout(liveReducer, {
    text: announcementFor(itemIds, activeId, say),
  });

  const [track, sendTrack] = useReducerWithBailout(trackReducer, {
    centredId: null,
    targetId: null,
  });

  useInsertionEffect(() => {
    rootRef.current = root;
    settingsRef.current = settings;
    sayRef.current = say;
  });

  const rested = useCallback(
    (itemId: string | null) => {
      sendLive({
        type: "announced",
        text: announcementFor(rootRef.current.state.itemIds, itemId, sayRef.current),
      });
    },
    [sendLive],
  );

  const bind = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;

      const controller = createSlideTrack(node, {
        gallery: rootRef,
        settings: settingsRef,
        hold: () => rootRef.current.trackHoldRef.current?.() ?? "free",
        send: sendTrack,
        commit: (action) => flushSync(() => sendTrack(action)),
        rested,
      });

      trackRef.current = controller;

      const unregister = rootRef.current.registerSlides(controller);

      return () => {
        unregister();
        trackRef.current = null;
        controller.destroy();
      };
    },
    [sendTrack, rested],
  );

  // Keyed on the order, not the array: a new array with the same IDs moves nothing.
  const order = itemIds.join("\n");

  useLayoutEffect(() => trackRef.current?.reordered(), [order]);

  // A controlled parent can choose another item while the viewer is open.
  useLayoutEffect(() => {
    const controller = trackRef.current;

    controller?.snapToActive(settingsRef.current.reduced ? "auto" : "smooth");

    // A change that does not scroll, such as opening on the slide already centred,
    // still has one announcement. A swipe waits for settle instead.
    if (controller?.settled() && activeId !== null && controller.centred() === activeId) {
      rested(activeId);
    }
  }, [activeId, rested]);

  // The open's first frame mounts only the slide the morph lands on. Its neighbours mount in
  // a render of their own right after, while the morph flies on the compositor, so the tap's
  // frame does not also build them (MAR-599). Their boxes are there from the start: the window's
  // boxes and spacers follow `mountReach` at once, since a change to them moves the snap points,
  // and WebKit then snaps the track to another slide.
  const contentReach = useDeferredValue(mountReach, 0);

  const slideWindow = useMemo<SlideWindow>(() => {
    const at = (itemId: string | null) => (itemId === null ? -1 : (positions.get(itemId) ?? -1));

    return {
      reach: mountReach,
      contentReach,
      positions,
      anchors: [at(activeId), at(track.centredId), at(track.targetId)],
      activeId,
    };
  }, [mountReach, contentReach, positions, activeId, track.centredId, track.targetId]);

  // Slides rendered in this pass read the new window at once; the rest hear of it below.
  const windowRef = useRef(slideWindow);
  const listenersRef = useRef(new Set<() => void>());

  // Slides rendered in this same pass read the window through `span` while they render, so it
  // has to be current before they do; an effect would hand them the last render's window.
  // eslint-disable-next-line react-hooks/refs
  windowRef.current = slideWindow;

  const { registerSlide } = root;

  const slideTrack = useMemo<SlideTrack>(
    () => ({
      registerSlide,
      subscribe: (listener) => {
        listenersRef.current.add(listener);

        return () => {
          listenersRef.current.delete(listener);
        };
      },
      span: (itemId) => {
        const { positions: at, anchors, reach, contentReach: content } = windowRef.current;
        const span = slideSpan(at.get(itemId) ?? -1, anchors, reach, at.size, content);

        return span.kind === "spacer" ? `spacer:${span.slides}` : span.kind;
      },
      active: (itemId) => windowRef.current.activeId === itemId,
    }),
    [registerSlide],
  );

  useLayoutEffect(() => {
    for (const listener of listenersRef.current) listener();
  }, [slideWindow]);

  // Rendered from item IDs, the track asks only for the window's slides (MAR-581).
  const renderedRef = useRef<ReadonlyMap<string, RenderedSlide>>(new Map());
  let slides: ReactNode = null;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the public children contract is slide elements or a slide renderer, as React's own render props are.
  if (typeof children === "function") {
    // The cache only hands back elements the same renderer made for the same slide, so a render
    // React discards leaves nothing wrong in it, and keeping it in render lets React skip them.
    // eslint-disable-next-line react-hooks/refs
    const kept = renderedRef.current;
    const windowed = windowedSlides(children, slideWindow.anchors, mountReach, itemIds, kept);

    // eslint-disable-next-line react-hooks/refs
    renderedRef.current = windowed.rendered;
    slides = windowed.slides;
  } else {
    slides = children;
  }

  const named = props["aria-label"] != null || props["aria-labelledby"] != null;

  const carousel = {
    "data-slot": "ombra-track",
    ...props,
    role: "region",
    "aria-roledescription": "carousel",
    // The track scrolls, so it has to be in the tab order. Arrow keys still change
    // slides: the dialog handles them and prevents the native scroll.
    tabIndex: 0,
    className: cn(
      // Each slide is 86% of the track, so its neighbours peek in from both sides.
      // `isolate` keeps the active slide's raise inside the track, under the chrome.
      "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
      className,
    ),
    children: (
      <>
        {/* role=status is the polite live region. Its text changes once per rested slide. */}
        <p role="status" data-slot="ombra-live" className="pointer-events-none sr-only">
          {text}
        </p>
        <div aria-hidden="true" className={SPACER} />
        <SlideTrackContext.Provider value={slideTrack}>{slides}</SlideTrackContext.Provider>
        <div aria-hidden="true" className={SPACER} />
      </>
    ),
  };

  if (!named) carousel["aria-label"] = "Photos";

  // useRender merges the local and caller refs, including React 19 ref cleanups.
  return useRender({
    render,
    ref: [bind, ref ?? null],
    props: carousel,
  });
}

/**
 * One item's snap box. It keeps its size while the viewer is pulled or a photo is zoomed, so
 * the track never re-snaps under a gesture. Captions and other markup go inside it as children.
 *
 * Never transform the slide itself: browsers take snap positions from the transformed box,
 * so a scale or translate here moves the snap point. Animate the children instead.
 */
export function OmbraSlide(props: OmbraSlideProps) {
  const track = useContext(SlideTrackContext);

  // Outside `OmbraSlides` there is no window, and the content stays.
  return track ? <TrackedSlide track={track} {...props} /> : <LooseSlide {...props} />;
}

function TrackedSlide({ track, ...props }: OmbraSlideProps & { track: SlideTrack }) {
  const { itemId } = props;

  const span = useSyncExternalStore(
    track.subscribe,
    () => track.span(itemId),
    () => track.span(itemId),
  );

  const active = useSyncExternalStore(
    track.subscribe,
    () => track.active(itemId),
    () => track.active(itemId),
  );

  if (span === "none") return null;

  if (span.startsWith("spacer:"))
    return <FarSlides slides={Number(span.slice("spacer:".length))} />;

  // Just outside the window, the slide keeps its box and drops its content, so a swipe always
  // has a snap point to land on.
  return (
    <SlideBox
      {...props}
      active={active}
      mounted={span === "content"}
      registerSlide={track.registerSlide}
    />
  );
}

function LooseSlide(props: OmbraSlideProps) {
  const { registerSlide, state } = useOmbraRoot();

  return (
    <SlideBox
      {...props}
      active={state.activeId === props.itemId}
      mounted
      registerSlide={registerSlide}
    />
  );
}

function SlideBox({
  itemId,
  ref,
  className,
  render,
  children,
  active,
  mounted,
  registerSlide,
  ...props
}: OmbraSlideProps & {
  active: boolean;
  mounted: boolean;
  registerSlide: OmbraRootContextValue["registerSlide"];
}) {
  const register = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;

      return registerSlide({ itemId, element });
    },
    [itemId, registerSlide],
  );

  return (
    <SlideContext.Provider value={itemId}>
      {useRender({
        render,
        ref: [register, ref ?? null],
        props: {
          "data-slot": "ombra-slide",
          "data-active": active ? "true" : "false",
          role: "group",
          "aria-roledescription": "slide",
          ...props,
          // Peeking neighbours stay on screen. Only the active slide is exposed.
          "aria-hidden": active ? undefined : true,
          children: mounted ? children : null,
          className: cn(
            // A size container, so the media inside can fit itself to the slide. Size
            // containment makes each slide a stacking context, painted in DOM order, so the
            // active one is raised: a zoomed photo spreads over the peeking neighbours, and
            // the next slide would otherwise paint on top of it.
            "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1",
            // A zoomed photo shows alone: its neighbours fade out until it returns to its
            // fitted size, or a pan past its edge hands off to one of them (MAR-163).
            "transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0",
            className,
          ),
        },
      })}
    </SlideContext.Provider>
  );
}

/**
 * The full-size media a morph lands on. It sizes itself to the largest box of its intrinsic
 * ratio that fits its parent's size container, centred, which is where the open morph ends
 * and the close morph leaves from. Any image renderer inside it works: a native `img`,
 * Next.js `Image`, a `picture`. The first `<img>` inside receives a decoded source when a
 * swipe catches it still loading, and its loads and errors set `data-status`.
 *
 * Without `width` and `height`, the media takes the image's natural size once it loads. Until
 * then it takes the size of its trigger's loaded thumbnail, or stays transparent when there is
 * none, so it never paints at a guessed size and jumps.
 *
 * `OmbraSlide` is a size container, so media directly in a slide fills it. Beside a caption,
 * give the media a parent of its own with `container-type: size` that centres it.
 */
export function OmbraMedia({ width, height, ref, className, render, ...props }: OmbraMediaProps) {
  const itemId = useSlideItem("OmbraMedia");
  const { registerMedia, triggerFor } = useOmbraRoot();
  const [media, sendMedia] = useReducerWithBailout(mediaReducer, initialMediaState);
  const size = mediaSize(width, height, media);
  const measuring = width === undefined || height === undefined;

  // Media that measures itself borrows the size of the thumbnail it opens from, which is
  // already on the page, so an open before the full image loads still has a box to land on.
  useLayoutEffect(() => {
    if (!measuring) return;

    const thumbnail = imageIn(triggerFor(itemId)?.media ?? null);

    if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
      sendMedia({
        type: "thumbnail-measured",
        width: thumbnail.naturalWidth,
        height: thumbnail.naturalHeight,
      });
    }
  }, [measuring, itemId, triggerFor, sendMedia]);
  const sizeWidth = size?.width;
  const sizeHeight = size?.height;

  const register = useCallback(
    (element: HTMLElement | null) => {
      // A morph needs the size, so media still measuring itself is not a landing yet.
      if (!element || sizeWidth === undefined || sizeHeight === undefined) return;

      return registerMedia({ itemId, element, width: sizeWidth, height: sizeHeight });
    },
    [itemId, sizeWidth, sizeHeight, registerMedia],
  );

  // Follows the node itself, so a `render` that swaps the element listens on the new one.
  const listen = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;

      const report = (image: HTMLImageElement) => {
        if (image.naturalWidth > 0 && showsStandIn(image)) {
          sendMedia({ type: "thumbnail-shown" });
        } else if (image.naturalWidth > 0) {
          sendMedia({
            type: "image-loaded",
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
        } else if (image.getAttribute("src") || image.getAttribute("srcset")) {
          sendMedia({ type: "image-failed" });
        }
      };

      // A cached image can finish before this listens, and a node that replaces another
      // may still be loading its own.
      const image = imageIn(element);

      if (image?.complete) report(image);
      else if (image) sendMedia({ type: "image-pending" });

      // Load and error do not bubble, so listen while they pass down to the image. A failed
      // image has no natural width, so `report` tells the two apart.
      const settled = (event: Event) => {
        const target = imageIn(element);

        if (target && event.target === target) report(target);
      };

      element.addEventListener("load", settled, true);
      element.addEventListener("error", settled, true);

      return () => {
        element.removeEventListener("load", settled, true);
        element.removeEventListener("error", settled, true);
      };
    },
    [sendMedia],
  );

  const hidden = size === null && media.status !== "error";
  const ratio = size ? size.width / size.height : 1;

  // The ratio goes through CSSOM, which a strict style CSP allows, rather than a `style` prop
  // (MAR-593). A new ratio makes a new callback, so React writes it before the frame paints.
  const fit = useCallback(
    (element: HTMLElement | null) => {
      element?.style.setProperty("--ombra-media-ratio", `${ratio}`);
    },
    [ratio],
  );

  return useRender({
    render,
    ref: [fit, register, listen, ref ?? null],
    props: {
      "data-slot": "ombra-media",
      "data-status": media.status,
      ...props,
      className: cn(
        // m-auto centres it in a flex parent, which is where the morph expects it. It fits
        // the slide at its ratio: as wide as the slide, or as tall, whichever is smaller.
        "relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain",
        hidden && "opacity-0",
        // Media that measures itself fades in once its size is known.
        measuring && "transition-opacity duration-200 ease-out motion-reduce:transition-none",
        className,
      ),
    },
  });
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
