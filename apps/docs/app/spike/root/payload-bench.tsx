"use client";

import { OmbraCounter } from "../../../../../registry/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraContent,
  OmbraPortal,
  OmbraTitle,
} from "../../../../../registry/ombra/ombra-dialog";
import {
  OmbraRoot,
  useOmbraPayload,
  useOmbraState,
} from "../../../../../registry/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "../../../../../registry/ombra/ombra-slides";
import { OmbraTrigger } from "../../../../../registry/ombra/ombra-trigger";
import type { OmbraGalleryItem } from "../../../../../registry/core/src/types";

import { photos } from "../photos";

type Message = { id: string; photos: readonly OmbraGalleryItem[] };

const messages: readonly Message[] = [
  { id: "m1", photos: photos.slice(0, 2) },
  { id: "m2", photos: photos.slice(2, 5) },
];

function photosOf(messageId: string | null): readonly OmbraGalleryItem[] {
  return messages.find((message) => message.id === messageId)?.photos ?? [];
}

/** Counts renders of a row (`row:<message ID>`) or a trigger (its photo ID), for the render count test. */
function counted(key: string) {
  if (typeof window === "undefined") return;

  const renders = (window.ombraRenders ??= {});

  renders[key] = (renders[key] ?? 0) + 1;
}

function Row({ message }: { message: Message }) {
  counted(`row:${message.id}`);

  return (
    <li data-testid={`row-${message.id}`} className="flex gap-2">
      {message.photos.map((photo) => (
        <OmbraTrigger
          key={photo.id}
          itemId={photo.id}
          payload={message.id}
          render={(props) => {
            counted(photo.id);

            return <button type="button" {...props} />;
          }}
          className="block size-20 overflow-hidden rounded-md"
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
    </li>
  );
}

function Viewer() {
  const { activeId } = useOmbraState();
  // The message whose photo was pressed: the viewer swipes through its photos only.
  const gallery = photosOf(useOmbraPayload());
  const active = gallery.find((photo) => photo.id === activeId);

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <OmbraTitle className="sr-only">{active?.alt}</OmbraTitle>
        <OmbraCounter className="p-3 font-mono text-xs" />
        <div className="min-h-0 flex-1">
          <OmbraSlides>
            {gallery.map((photo) => (
              <OmbraSlide key={photo.id} itemId={photo.id}>
                <OmbraMedia width={photo.width} height={photo.height}>
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    width={photo.width}
                    height={photo.height}
                    draggable={false}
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

/** One root for a feed of messages, each its own gallery. */
export function PayloadBench() {
  return (
    <OmbraRoot
      itemIds={(messageId) => photosOf(messageId).map((photo) => photo.id)}
      morph="fade"
      // Kept outside React state, so recording an ask renders nothing.
      onActiveIdChange={(itemId) => {
        (window.ombraActiveAsks ??= []).push(itemId);
      }}
    >
      <ol className="grid gap-2">
        {messages.map((message) => (
          <Row key={message.id} message={message} />
        ))}
      </ol>
      <Viewer />
    </OmbraRoot>
  );
}
