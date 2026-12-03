"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { photos } from "./photos";

export function ReducedMotion() {
  return (
    <div className="grid gap-8 sm:grid-cols-2">
      <Gallery morph="flip" label="Photos, flip" />
      <Gallery morph="fade" label="Photos, fade" />
    </div>
  );
}

const button = "rounded-full p-2 disabled:opacity-40";

/**
 * One lightbox per engine. Each is a root of its own, so `morph` applies to it alone.
 * With reduced motion turned on in the system settings, both fade.
 */
function Gallery({ morph, label }: { morph: "flip" | "fade"; label: string }) {
  return (
    <OmbraRoot itemIds={photos.map((photo) => photo.id)} morph={morph}>
      <section aria-label={label} className="flex flex-col gap-3">
        <h3 className="font-mono text-xs text-foreground/70">morph=&quot;{morph}&quot;</h3>
        <div className="grid grid-cols-2 gap-2">
          {photos.map((photo) => (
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
      </section>

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label={label}>
          <header className="flex justify-end gap-1 p-3">
            <OmbraPrevious aria-label="Previous photo" className={button}>
              <ChevronLeft aria-hidden="true" className="size-5" />
            </OmbraPrevious>
            <OmbraNext aria-label="Next photo" className={button}>
              <ChevronRight aria-hidden="true" className="size-5" />
            </OmbraNext>
            <OmbraClose aria-label="Close" className={button}>
              <X aria-hidden="true" className="size-5" />
            </OmbraClose>
          </header>
          <div className="min-h-0 flex-1 pb-3">
            <OmbraSlides>
              {photos.map((photo) => (
                <OmbraSlide key={photo.id} itemId={photo.id} aria-label={photo.alt}>
                  <OmbraMedia width={photo.width} height={photo.height}>
                    <img
                      src={photo.src}
                      srcSet={photo.srcSet}
                      sizes="100vw"
                      alt=""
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
    </OmbraRoot>
  );
}
