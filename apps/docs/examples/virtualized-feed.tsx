"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRef } from "react";

import { OmbraCounter, OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { landscapes } from "./landscapes";
import type { Photo } from "./photos";

const COLUMNS = 3;
const ROW_HEIGHT = 112;
const GAP = 8;

/** 1,200 posts: the twelve landscapes a hundred times over, each post with an ID of its own. */
const posts: readonly Photo[] = Array.from({ length: 100 }, (_, round) =>
  landscapes.map((photo, column) => {
    const number = round * landscapes.length + column + 1;

    return { ...photo, id: `${photo.id}-${number}`, alt: `${number}. ${photo.alt}` };
  }),
).flat();

const postIds = posts.map((photo) => photo.id);
const rowCount = Math.ceil(posts.length / COLUMNS);

export function VirtualizedFeed() {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Only the rows in view, and a few either side, are on the page, with their triggers.
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT + GAP,
    overscan: 2,
  });

  return (
    <OmbraRoot
      // Every post is an item, mounted or not, so a row that scrolls away keeps its place.
      itemIds={postIds}
      // The viewer asks for a post whose trigger is not mounted: scroll its row into view.
      // It morphs onto the tile once the row renders, and the grid follows each swipe.
      revealItem={(itemId) => {
        const index = postIds.indexOf(itemId);

        if (index < 0) return false;

        virtualizer.scrollToIndex(Math.floor(index / COLUMNS), { align: "center" });
      }}
    >
      <div
        ref={scrollRef}
        data-testid="virtualized-feed"
        className="h-[28rem] overflow-y-auto rounded-md border border-foreground/10 p-2"
      >
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => (
            <div
              key={row.key}
              className="absolute inset-x-0 top-0 grid grid-cols-3 gap-2"
              style={{ height: ROW_HEIGHT, transform: `translateY(${row.start}px)` }}
            >
              {posts
                .slice(row.index * COLUMNS, row.index * COLUMNS + COLUMNS)
                .map((photo, column) => (
                  <OmbraTrigger
                    key={photo.id}
                    itemId={photo.id}
                    className="relative block overflow-hidden rounded-md"
                  >
                    <img
                      src={photo.thumbSrc}
                      alt={photo.alt}
                      width={photo.width}
                      height={photo.height}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 font-mono text-xs text-white tabular-nums">
                      {row.index * COLUMNS + column + 1}
                    </span>
                  </OmbraTrigger>
                ))}
            </div>
          ))}
        </div>
      </div>
      <Viewer />
    </OmbraRoot>
  );
}

const button = "rounded-full p-2 disabled:opacity-40";

function Viewer() {
  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Feed">
        <OmbraChrome>
          <header className="flex items-center justify-between gap-3 p-3">
            <OmbraCounter className="px-2 font-mono text-xs text-(--ombra-ink)/70 tabular-nums" />
            <div className="flex items-center gap-1">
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
          {/* A slide far from view mounts no media, so 1,200 slides stay light. */}
          <OmbraSlides>
            {posts.map((photo, index) => (
              <OmbraSlide
                key={photo.id}
                itemId={photo.id}
                aria-label={`${index + 1} of ${posts.length}`}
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
