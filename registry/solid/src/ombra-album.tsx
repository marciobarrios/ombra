/** @jsxImportSource @solidjs/web */
import { cn } from "cn";
import { For, Show, omit, useContext } from "solid-js";

import { OmbraBackdrop } from "./ombra-backdrop";
import { OmbraCaption } from "./ombra-caption";
import { OmbraChrome } from "./ombra-chrome";
import { OmbraClose } from "./ombra-close";
import { OmbraContent } from "./ombra-content";
import { RootContext } from "./ombra-context";
import { OmbraCounter } from "./ombra-counter";
import { OmbraIcon } from "./ombra-icon";
import { OmbraMedia } from "./ombra-media";
import { OmbraNext } from "./ombra-next";
import { OmbraPortal } from "./ombra-portal";
import { OmbraPrevious } from "./ombra-previous";
import { OmbraRoot } from "./ombra-root";
import type { OmbraRootProps } from "./ombra-root";
import { OmbraSlide } from "./ombra-slide";
import { OmbraSlides } from "./ombra-slides";
import { OmbraTitle } from "./ombra-title";
import { OmbraTrigger } from "./ombra-trigger";

/** The recipe's own photo shape. The root needs only the IDs. */
export type OmbraAlbumPhoto = {
  id: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  /** The fallback source. */
  src: string;
  /** Sources the browser may prefer, such as a modern format, offered through `<source>`. */
  sources?: readonly { srcSet: string; type: string }[];
};

export type OmbraAlbumProps = Omit<
  OmbraRootProps,
  "children" | "defaultPayload" | "itemIds" | "onPayloadChange" | "payload"
> & {
  /** The album's name: the cover's label and the viewer's visible title. */
  title: string;
  /** The first photo is the cover. */
  photos: readonly OmbraAlbumPhoto[];
  /** Class on the cover. */
  class?: string | undefined;
};

/** `<picture>` lays out as its image, which takes the class. */
function Picture(props: { photo: OmbraAlbumPhoto; sizes: string; class: string }) {
  return (
    <picture class="contents">
      <For each={props.photo.sources} keyed={(source) => source.type}>
        {(source) => <source type={source().type} sizes={props.sizes} srcset={source().srcSet} />}
      </For>
      <img
        src={props.photo.src}
        alt=""
        width={props.photo.width}
        height={props.photo.height}
        draggable="false"
        class={props.class}
      />
    </picture>
  );
}

/**
 * A second recipe from the same public parts as the gallery: one cover opens the whole album, the
 * header holds the title and every control, photos render through `<picture>`, and there is no
 * thumbnail strip and no zoom. Each of those is a JSX choice in this file.
 */
export function OmbraAlbum(props: OmbraAlbumProps) {
  return (
    <Show when={props.photos[0]}>
      {(cover) => (
        <OmbraRoot
          {...omit(props, "title", "photos", "class")}
          itemIds={props.photos.map((photo) => photo.id)}
        >
          <OmbraTrigger
            itemId={cover().id}
            class={cn(
              "relative block w-full overflow-hidden rounded-[6px] text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
              props.class,
            )}
          >
            {/* Without a height from `class`, the image's width and height give the cover its
                ratio, before it loads too. */}
            <Picture
              photo={cover()}
              sizes="(min-width: 768px) 40vw, 100vw"
              class="h-full w-full object-cover"
            />
            {/* The cover is named by this text, so speech input can say what it shows. */}
            <span class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/60 to-transparent p-3 pt-10 text-white">
              <span class="text-base font-medium">{props.title}</span>
              <span class="font-mono text-xs">{`${props.photos.length} photos`}</span>
            </span>
          </OmbraTrigger>
          <AlbumViewer title={props.title} photos={props.photos} />
        </OmbraRoot>
      )}
    </Show>
  );
}

function AlbumViewer(props: Pick<OmbraAlbumProps, "title" | "photos">) {
  const context = useContext(RootContext);

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-album">
        <OmbraChrome>
          <header
            data-slot="ombra-album-header"
            class="flex touch-none items-center gap-1 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))]"
          >
            <div class="flex min-w-0 flex-1 flex-col">
              <OmbraTitle class="truncate text-base font-medium">{props.title}</OmbraTitle>
              <OmbraCounter class="font-mono text-xs whitespace-nowrap text-(--ombra-ink)/70 tabular-nums">
                {({ position, count }) => `${position} of ${count}`}
              </OmbraCounter>
            </div>
            {/* Right to left, previous points right and next points left. */}
            <OmbraPrevious aria-label="Previous photo">
              <OmbraIcon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
            </OmbraPrevious>
            <OmbraNext aria-label="Next photo">
              <OmbraIcon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
            </OmbraNext>
            <OmbraClose aria-label="Close album">
              <OmbraIcon path="M5 5 L15 15 M15 5 L5 15" />
            </OmbraClose>
          </header>
        </OmbraChrome>

        <div class="relative min-h-0 min-w-0 flex-1">
          {/* Album photos have no thumbnail to show while a slide mounts, so every one stays. */}
          <OmbraSlides aria-label={props.title} mountReach={Infinity}>
            {(index, itemId) => (
              <Show when={props.photos[index()]}>
                {(photo) => (
                  <OmbraSlide itemId={itemId} aria-label={photo().alt} class="flex-col">
                    <div class="flex min-h-0 w-full flex-1 px-3 [container-type:size]">
                      <OmbraMedia
                        width={photo().width}
                        height={photo().height}
                        class="group/media rounded-[6px] data-[status=error]:bg-(--ombra-ink)/5"
                      >
                        {/* `<picture>` lays out as its image, so the image fills the media itself. */}
                        <Picture
                          photo={photo()}
                          sizes="100vw"
                          class="h-full w-full rounded-[6px] object-contain group-data-[status=error]/media:opacity-0"
                        />
                        {/* A failed photo keeps its box, and the viewer stays usable around it. */}
                        <span
                          data-slot="ombra-media-fallback"
                          class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
                        >
                          This photo could not load.
                        </span>
                      </OmbraMedia>
                    </div>
                    <OmbraChrome class="w-full pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
                      <OmbraCaption
                        described={itemId === context.gallery.activeId && Boolean(photo().caption)}
                      >
                        {photo().caption}
                      </OmbraCaption>
                    </OmbraChrome>
                  </OmbraSlide>
                )}
              </Show>
            )}
          </OmbraSlides>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
