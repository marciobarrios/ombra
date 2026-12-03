"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useReducer } from "react";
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

const PAGE_SIZE = 4;

/** How many photos have arrived, and whether the next page is on its way. */
type Feed = { loaded: number; loading: boolean };

type FeedEvent =
  | { type: "load-more-pressed" }
  | { type: "last-photo-reached" }
  | { type: "page-arrived" };

function feedReducer(feed: Feed, event: FeedEvent): Feed {
  switch (event.type) {
    case "load-more-pressed":
    case "last-photo-reached":
      if (feed.loading || feed.loaded >= landscapes.length) return feed;

      return { ...feed, loading: true };
    case "page-arrived":
      return { loaded: Math.min(feed.loaded + PAGE_SIZE, landscapes.length), loading: false };
  }
}

export function LoadMore() {
  const [feed, dispatch] = useReducer(feedReducer, { loaded: PAGE_SIZE, loading: false });
  const shown = landscapes.slice(0, feed.loaded);
  const hasMore = feed.loaded < landscapes.length;

  // Stands in for a request to your API: the next page arrives a moment later.
  useEffect(() => {
    if (!feed.loading) return;

    const timer = setTimeout(() => dispatch({ type: "page-arrived" }), 600);

    return () => clearTimeout(timer);
  }, [feed.loading]);

  return (
    <OmbraRoot itemIds={shown.map((photo) => photo.id)}>
      <div className="flex flex-col items-center gap-4">
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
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
                className="size-full object-cover"
              />
            </OmbraTrigger>
          ))}
        </div>
        {hasMore ? (
          <button
            type="button"
            disabled={feed.loading}
            onClick={() => dispatch({ type: "load-more-pressed" })}
            className="rounded-md border border-foreground/15 px-3 py-1.5 text-sm hover:bg-foreground/5 disabled:opacity-50"
          >
            {feed.loading ? "Loading…" : "Load more"}
          </button>
        ) : null}
      </div>
      <Viewer photos={shown} hasMore={hasMore} loading={feed.loading} dispatch={dispatch} />
    </OmbraRoot>
  );
}

type ViewerProps = {
  photos: readonly Photo[];
  hasMore: boolean;
  loading: boolean;
  dispatch: Dispatch<FeedEvent>;
};

const button = "rounded-full p-2 disabled:opacity-40";

/** A child of the root, so it can tell when the viewer reaches the last photo. */
function Viewer({ photos, hasMore, loading, dispatch }: ViewerProps) {
  const { open, index, itemIds } = useOmbraState();
  const onLast = open && index === itemIds.length - 1;

  // Infinite scroll inside the viewer: the last photo asks for the next page.
  useEffect(() => {
    if (onLast && hasMore) dispatch({ type: "last-photo-reached" });
  }, [onLast, hasMore, dispatch]);

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Landscapes">
        <OmbraChrome>
          <header className="flex items-center justify-between gap-3 p-3">
            <OmbraCounter className="px-2 font-mono text-xs text-(--ombra-ink)/70 tabular-nums">
              {({ position, count }) => `${position} / ${count}${hasMore ? "+" : ""}`}
            </OmbraCounter>
            <div className="flex items-center gap-1">
              <span role="status" className="px-2 text-xs text-(--ombra-ink)/70">
                {loading ? "Loading more…" : ""}
              </span>
              <OmbraPrevious aria-label="Previous photo" className={button}>
                <ChevronLeft aria-hidden="true" className="size-5" />
              </OmbraPrevious>
              <OmbraNext aria-label="Next photo" className={button}>
                <ChevronRight aria-hidden="true" className="size-5" />
              </OmbraNext>
              <OmbraClose aria-label="Close" className={button}>
                <X aria-hidden="true" className="size-5" />
              </OmbraClose>
            </div>
          </header>
        </OmbraChrome>
        <div className="min-h-0 flex-1 pb-3">
          <OmbraSlides>
            {photos.map((photo, photoIndex) => (
              <OmbraSlide
                key={photo.id}
                itemId={photo.id}
                aria-label={`${photoIndex + 1} of ${photos.length}`}
              >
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
            ))}
          </OmbraSlides>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
