"use client";

import { ArrowUpToLine, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useReducer } from "react";
import type { Dispatch } from "react";

import { OmbraCounter, OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot, useOmbraState } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { landscapes } from "./landscapes";
import type { Photo } from "./photos";

const PAGE_SIZE = 8;
const NEWER_SIZE = 2;

// The viewer asks for the next page this many photos before the last, so it has arrived by the
// time a swipe gets there.
const FETCH_AHEAD = 3;

/**
 * The posts on screen, numbered: older posts count up from `first`, and newer ones, which arrive
 * at the top, count down. Each request waits for its page.
 */
type Feed = { first: number; last: number; older: "idle" | "loading"; newer: "idle" | "loading" };

type FeedEvent =
  | { type: "end-neared" }
  | { type: "older-arrived" }
  | { type: "newer-requested" }
  | { type: "newer-arrived" };

function feedReducer(feed: Feed, event: FeedEvent): Feed {
  switch (event.type) {
    case "end-neared":
      return feed.older === "loading" ? feed : { ...feed, older: "loading" };
    case "older-arrived":
      return { ...feed, last: feed.last + PAGE_SIZE, older: "idle" };
    case "newer-requested":
      return feed.newer === "loading" ? feed : { ...feed, newer: "loading" };
    case "newer-arrived":
      return { ...feed, first: feed.first - NEWER_SIZE, newer: "idle" };
  }
}

/** The feed never ends: post `n` repeats the landscapes under an ID of its own. */
function post(n: number): Photo {
  const count = landscapes.length;
  const photo = landscapes[((n % count) + count) % count];

  if (!photo) throw new Error("The feed needs photos.");

  return { ...photo, id: `post-${n}` };
}

function postOf(itemId: string): Photo {
  return post(Number(itemId.slice("post-".length)));
}

function posts(feed: Feed): Photo[] {
  return Array.from({ length: feed.last - feed.first }, (_, offset) => post(feed.first + offset));
}

/** Stands in for a request to your API: the page arrives a moment after it is asked for. */
function useArrival(loading: boolean, arrived: () => void) {
  useEffect(() => {
    if (!loading) return;

    const timer = setTimeout(arrived, 600);

    return () => clearTimeout(timer);
  }, [loading, arrived]);
}

export function EndlessFeed() {
  const [feed, dispatch] = useReducer(feedReducer, {
    first: 0,
    last: PAGE_SIZE,
    older: "idle",
    newer: "idle",
  });

  const shown = posts(feed);

  useArrival(
    feed.older === "loading",
    useCallback(() => dispatch({ type: "older-arrived" }), []),
  );
  useArrival(
    feed.newer === "loading",
    useCallback(() => dispatch({ type: "newer-arrived" }), []),
  );

  // Infinite scroll on the page: the next page loads when the end of the grid comes into view.
  const watchEnd = useCallback((sentinel: HTMLDivElement | null) => {
    if (!sentinel) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) dispatch({ type: "end-neared" });
    });

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, []);

  return (
    <OmbraRoot itemIds={shown.map((photo) => photo.id)}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {shown.map((photo) => (
            <OmbraTrigger
              key={photo.id}
              itemId={photo.id}
              className="block aspect-[4/3] overflow-hidden rounded-md"
            >
              <img
                src={photo.thumbSrc}
                srcSet={photo.srcSet}
                sizes="(min-width: 640px) 25vw, 50vw"
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                className="size-full object-cover"
              />
            </OmbraTrigger>
          ))}
        </div>
        {/* A new sentinel for each page, so one still in view asks again once the page lands. */}
        <div key={feed.last} ref={watchEnd} className="py-2 text-center text-sm text-foreground/70">
          {feed.older === "loading" ? "Loading…" : ""}
        </div>
      </div>
      <Viewer feed={feed} dispatch={dispatch} />
    </OmbraRoot>
  );
}

type ViewerProps = { feed: Feed; dispatch: Dispatch<FeedEvent> };

const button = "rounded-full p-2 disabled:opacity-40";

/** The slides come from the item IDs, so the viewer never maps the whole feed. */
function renderSlide(index: number, itemId: string) {
  const photo = postOf(itemId);

  return (
    <OmbraSlide itemId={itemId} aria-label={`Photo ${index + 1}`}>
      <OmbraMedia width={photo.width} height={photo.height}>
        <img
          src={photo.src}
          srcSet={photo.srcSet}
          sizes="100vw"
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          draggable={false}
          className="rounded-[6px]"
        />
      </OmbraMedia>
    </OmbraSlide>
  );
}

/** A child of the root, so it can tell when the viewer nears the last photo. */
function Viewer({ feed, dispatch }: ViewerProps) {
  const { open, index, itemIds } = useOmbraState();
  const nearEnd = open && index >= itemIds.length - FETCH_AHEAD;

  // Fetch ahead: a few photos before the last, the viewer asks for the next page. It joins the
  // track behind the photo on screen, which stays where it is, even mid-swipe.
  useEffect(() => {
    if (nearEnd) dispatch({ type: "end-neared" });
  }, [nearEnd, dispatch]);

  const loading = feed.older === "loading" || feed.newer === "loading";

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Endless feed">
        <OmbraChrome>
          <header className="flex items-center justify-between gap-3 p-3">
            <OmbraCounter className="px-2 font-mono text-xs text-(--ombra-ink)/70 tabular-nums">
              {({ position, count }) => `${position} / ${count}+`}
            </OmbraCounter>
            <div className="flex items-center gap-1">
              <span role="status" className="px-2 text-xs text-(--ombra-ink)/70">
                {loading ? "Loading…" : ""}
              </span>
              {/* Newer photos join the track before the photo on screen. It does not move. */}
              <button
                type="button"
                disabled={feed.newer === "loading"}
                onClick={() => dispatch({ type: "newer-requested" })}
                className={button}
              >
                <ArrowUpToLine aria-hidden="true" className="size-5" />
                <span className="sr-only">Load newer photos</span>
              </button>
              <OmbraClose aria-label="Close" className={button}>
                <X aria-hidden="true" className="size-5" />
              </OmbraClose>
            </div>
          </header>
        </OmbraChrome>
        <div className="min-h-0 flex-1">
          <OmbraSlides>{renderSlide}</OmbraSlides>
        </div>
        <OmbraChrome className="flex justify-center gap-1 p-3">
          <OmbraPrevious aria-label="Previous photo" className={button}>
            <ChevronLeft aria-hidden="true" className="size-5" />
          </OmbraPrevious>
          <OmbraNext aria-label="Next photo" className={button}>
            <ChevronRight aria-hidden="true" className="size-5" />
          </OmbraNext>
        </OmbraChrome>
      </OmbraContent>
    </OmbraPortal>
  );
}
