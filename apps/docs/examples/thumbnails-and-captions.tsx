"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { OmbraCaption } from "@/components/ombra/ombra-caption";
import {
  OmbraCounter,
  OmbraNext,
  OmbraPrevious,
  OmbraThumbnail,
  OmbraThumbnails,
} from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
  OmbraTitle,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot, useOmbraState } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { landscapes } from "./landscapes";

export function ThumbnailsAndCaptions() {
  return (
    <OmbraRoot itemIds={landscapes.map((photo) => photo.id)}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
        {landscapes.map((photo) => (
          <figure key={photo.id} className="min-w-0">
            <OmbraTrigger
              itemId={photo.id}
              className="block aspect-[3/2] w-full overflow-hidden rounded-md"
            >
              <img
                src={photo.thumbSrc}
                srcSet={photo.srcSet}
                sizes="(min-width: 640px) 33vw, 50vw"
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                className="size-full object-cover"
              />
            </OmbraTrigger>
            <figcaption className="mt-1.5 truncate text-xs text-muted-foreground">
              {photo.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <Viewer />
    </OmbraRoot>
  );
}

/** A child of the root, so the title and the caption follow the photo on screen. */
function Viewer() {
  const { index } = useOmbraState();
  const active = landscapes[Math.max(0, index)];

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent className="p-0">
        <OmbraTitle className="sr-only">{active?.alt ?? "Photo"}</OmbraTitle>
        <div data-slot="ombra-sheet" className="flex min-h-0 min-w-0 flex-1 flex-col">
          <OmbraChrome>
            <header className="flex justify-end pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3">
              <OmbraClose aria-label="Close">
                <X aria-hidden="true" className="size-5" />
              </OmbraClose>
            </header>
          </OmbraChrome>

          <div className="relative min-h-0 flex-1">
            <OmbraSlides aria-label="Photographs">
              {landscapes.map((photo, photoIndex) => (
                <OmbraSlide
                  key={photo.id}
                  itemId={photo.id}
                  aria-label={`${photoIndex + 1} of ${landscapes.length}`}
                >
                  <OmbraMedia width={photo.width} height={photo.height}>
                    <img
                      src={photo.src}
                      srcSet={photo.srcSet}
                      sizes="100vw"
                      alt={photo.id === active?.id ? photo.alt : ""}
                      width={photo.width}
                      height={photo.height}
                      draggable={false}
                      className="rounded-[6px]"
                      fetchPriority={photo.id === active?.id ? "high" : "low"}
                    />
                  </OmbraMedia>
                </OmbraSlide>
              ))}
            </OmbraSlides>
            <OmbraChrome className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-[max(0.5rem,env(safe-area-inset-left))]">
              <OmbraPrevious
                aria-label="Previous photo"
                className="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </OmbraPrevious>
            </OmbraChrome>
            <OmbraChrome className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-[max(0.5rem,env(safe-area-inset-right))]">
              <OmbraNext
                aria-label="Next photo"
                className="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <ChevronRight aria-hidden="true" className="size-5" />
              </OmbraNext>
            </OmbraChrome>
          </div>

          {/* The caption and the count above the strip, all three hidden by a tap on the photo. */}
          <OmbraChrome>
            <footer className="flex flex-col gap-3 pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <div className="flex items-baseline justify-center gap-2">
                <OmbraCounter className="shrink-0 font-mono text-xs text-(--ombra-ink)/60 tabular-nums" />
                <OmbraCaption className="min-w-0">{active?.caption}</OmbraCaption>
              </div>
              <OmbraThumbnails aria-label="Thumbnails">
                {landscapes.map((photo) => (
                  <OmbraThumbnail
                    key={photo.id}
                    itemId={photo.id}
                    aria-label={photo.alt}
                    className="h-11 w-16"
                  >
                    <img
                      src={photo.thumbSrc}
                      alt=""
                      className="size-full rounded-md object-cover"
                    />
                  </OmbraThumbnail>
                ))}
              </OmbraThumbnails>
            </footer>
          </OmbraChrome>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
