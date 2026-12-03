"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSelectedLayoutSegments } from "next/navigation";
import { useEffect, useReducer, useRef } from "react";
import type { ReactNode } from "react";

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
import type { Photo } from "./photos";

const itemIds = photos.map((photo) => photo.id);

/** The folder these routes live in, such as `/photos`, read from any URL under it. */
function galleryPath(pathname: string): string {
  return pathname.replace(/\/photo\/[^/]+$/, "");
}

function photoPath(pathname: string, itemId: string): string {
  return `${galleryPath(pathname)}/photo/${itemId}`;
}

/**
 * The photo the intercepted route shows. A URL opened directly renders the full page instead,
 * and the `@modal` slot stays on its default.
 */
function useRoutedPhoto(): string | null {
  // Next.js may put a group of its own before the route, so look for it rather than at [0].
  const segments = useSelectedLayoutSegments("modal");
  const at = segments.indexOf("(.)photo");

  return at === -1 ? null : (segments[at + 1] ?? null);
}

/**
 * The last photo the URL showed. After a close the URL names no photo, but the viewer still
 * lands on the one it showed.
 */
function shownReducer(_shown: string | null, event: { type: "photo-routed"; itemId: string }) {
  return event.itemId;
}

/** Wraps the folder's layout, so the grid, the routes and the viewer share one root. */
export function PhotoRoutes({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const routed = useRoutedPhoto();
  const [shown, dispatch] = useReducer(shownReducer, routed);
  // One Back per close: a second Escape while the first is on its way would leave the gallery.
  const goingBack = useRef(false);

  useEffect(() => {
    goingBack.current = false;
  }, [routed]);

  // Kept during render, not in an effect, so a close never renders with no active photo.
  if (routed !== null && routed !== shown) dispatch({ type: "photo-routed", itemId: routed });

  return (
    <OmbraRoot
      itemIds={itemIds}
      open={routed !== null}
      // A trigger is a link, so its press has already pushed the URL. A close goes back.
      onOpenChange={(open) => {
        if (open || goingBack.current) return;

        goingBack.current = true;
        router.back();
      }}
      activeId={routed ?? shown}
      // Another photo replaces the entry, so Back still closes the viewer.
      onActiveIdChange={(itemId) => {
        if (routed !== null) router.replace(photoPath(pathname, itemId), { scroll: false });
      }}
    >
      {children}
      <Viewer />
    </OmbraRoot>
  );
}

/** The folder's page: every photo is a link to its own URL, and a trigger for the viewer. */
export function PhotoGrid() {
  const pathname = usePathname();

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {photos.map((photo) => (
        <OmbraTrigger
          key={photo.id}
          itemId={photo.id}
          nativeButton={false}
          render={<Link href={photoPath(pathname, photo.id)} scroll={false} />}
          className="block aspect-square overflow-hidden rounded-md"
        >
          <img
            src={photo.thumbSrc}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            className="size-full object-cover"
          />
        </OmbraTrigger>
      ))}
    </div>
  );
}

/** The photo's own page, for a URL opened directly, reloaded or shared. */
export function PhotoPage({ photo }: { photo: Photo }) {
  const pathname = usePathname();

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <Link href={galleryPath(pathname)} className="text-sm underline underline-offset-4">
        All photos
      </Link>
      <img
        src={photo.src}
        srcSet={photo.srcSet}
        sizes="(min-width: 768px) 48rem, 100vw"
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        className="h-auto w-full rounded-md"
      />
      <p className="text-sm text-muted-foreground">{photo.caption}</p>
    </article>
  );
}

function Viewer() {
  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent aria-label="Photos">
        <header className="flex justify-end gap-1 p-3">
          <OmbraPrevious aria-label="Previous photo">
            <ChevronLeft aria-hidden="true" className="size-5" />
          </OmbraPrevious>
          <OmbraNext aria-label="Next photo">
            <ChevronRight aria-hidden="true" className="size-5" />
          </OmbraNext>
          <OmbraClose aria-label="Close">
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
  );
}
