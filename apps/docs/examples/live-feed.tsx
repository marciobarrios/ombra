"use client";

import { ArrowDownUp, ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import { useReducer } from "react";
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

/** The order the feed shows, and the photos taken down since the page loaded. */
type Feed = { order: "newest" | "oldest"; removed: readonly string[] };

type FeedEvent =
  | { type: "order-toggled" }
  | { type: "photo-removed"; itemId: string }
  | { type: "feed-restored" };

function feedReducer(feed: Feed, event: FeedEvent): Feed {
  switch (event.type) {
    case "order-toggled":
      return { ...feed, order: feed.order === "newest" ? "oldest" : "newest" };
    case "photo-removed":
      return { ...feed, removed: [...feed.removed, event.itemId] };
    case "feed-restored":
      return { ...feed, removed: [] };
  }
}

/** `landscapes` lists the newest post first. */
function feedPhotos(feed: Feed): readonly Photo[] {
  const kept = landscapes.filter((photo) => !feed.removed.includes(photo.id));

  return feed.order === "newest" ? kept : [...kept].reverse();
}

export function LiveFeed() {
  const [feed, dispatch] = useReducer(feedReducer, { order: "newest", removed: [] });
  const photos = feedPhotos(feed);

  return (
    // The feed can change under an open viewer. The root follows `itemIds` and keeps the
    // photo on screen by its ID, wherever the change moves it.
    <OmbraRoot itemIds={photos.map((photo) => photo.id)}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-foreground/70">
            {feed.order === "newest" ? "Newest first" : "Oldest first"}, {photos.length} photos
          </p>
          {feed.removed.length > 0 ? (
            <button
              type="button"
              onClick={() => dispatch({ type: "feed-restored" })}
              className="rounded-md border border-foreground/15 px-3 py-1.5 text-sm hover:bg-foreground/5"
            >
              Restore removed photos
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo) => (
            <OmbraTrigger
              key={photo.id}
              itemId={photo.id}
              className="block aspect-square overflow-hidden rounded-md"
            >
              <img
                src={photo.thumbSrc}
                srcSet={photo.srcSet}
                sizes="(min-width: 640px) 25vw, 33vw"
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                className="size-full object-cover"
              />
            </OmbraTrigger>
          ))}
        </div>
      </div>
      <Viewer photos={photos} order={feed.order} dispatch={dispatch} />
    </OmbraRoot>
  );
}

type ViewerProps = {
  photos: readonly Photo[];
  order: Feed["order"];
  dispatch: Dispatch<FeedEvent>;
};

const button = "rounded-full p-2 disabled:opacity-40";

/** A child of the root, so its actions know which photo is on screen. */
function Viewer({ photos, order, dispatch }: ViewerProps) {
  const { activeId } = useOmbraState();

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Photo feed">
        <OmbraChrome>
          <header className="flex items-center justify-between gap-3 p-3">
            <OmbraCounter className="px-2 font-mono text-xs text-(--ombra-ink)/70 tabular-nums" />
            <div className="flex items-center gap-1">
              {/* Reorders the feed under the viewer. The photo on screen stays put. */}
              <button
                type="button"
                onClick={() => dispatch({ type: "order-toggled" })}
                className={button}
              >
                <ArrowDownUp aria-hidden="true" className="size-5" />
                <span className="sr-only">
                  {order === "newest" ? "Show oldest first" : "Show newest first"}
                </span>
              </button>
              {/* Removes the photo on screen. The viewer moves on to the next one. */}
              <button
                type="button"
                disabled={activeId === null || photos.length < 2}
                onClick={() => {
                  if (activeId !== null) dispatch({ type: "photo-removed", itemId: activeId });
                }}
                className={button}
              >
                <Trash2 aria-hidden="true" className="size-5" />
                <span className="sr-only">Remove photo</span>
              </button>
              <OmbraClose aria-label="Close" className={button}>
                <X aria-hidden="true" className="size-5" />
              </OmbraClose>
            </div>
          </header>
        </OmbraChrome>
        <div className="min-h-0 flex-1">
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
