/** @jsxImportSource @solidjs/web */
import { OmbraBackdrop } from "@ombra/solid/ombra-backdrop";
import { OmbraContent } from "@ombra/solid/ombra-content";
import { RootContext } from "@ombra/solid/ombra-context";
import { OmbraCounter } from "@ombra/solid/ombra-counter";
import { OmbraMedia } from "@ombra/solid/ombra-media";
import { OmbraPortal } from "@ombra/solid/ombra-portal";
import { OmbraRoot } from "@ombra/solid/ombra-root";
import { OmbraSlide } from "@ombra/solid/ombra-slide";
import { OmbraSlides } from "@ombra/solid/ombra-slides";
import { OmbraTitle } from "@ombra/solid/ombra-title";
import { OmbraTrigger } from "@ombra/solid/ombra-trigger";
import { For, useContext } from "solid-js";

import { photos } from "../photos";

const messages = [
  { id: "m1", photos: photos.slice(0, 2) },
  { id: "m2", photos: photos.slice(2, 5) },
];

const byId = new Map(photos.map((photo) => [photo.id, photo]));

const itemIds = (messageId: string | null) =>
  (messages.find((message) => message.id === messageId)?.photos ?? []).map((photo) => photo.id);

/** Names the dialog after the active photo. */
export function SolidPayloadTitle() {
  const context = useContext(RootContext);

  return <OmbraTitle class="sr-only">{byId.get(context.gallery.activeId ?? "")?.alt}</OmbraTitle>;
}

/** One root for a feed of messages, each its own gallery. */
export function SolidPayloadBench() {
  return (
    <OmbraRoot
      itemIds={itemIds}
      morph="fade"
      onActiveIdChange={(itemId) => {
        (window.ombraActiveAsks ??= []).push(itemId);
      }}
    >
      <ol class="grid gap-2">
        <For each={messages}>
          {(message) => (
            <li class="flex gap-2">
              <For each={message.photos}>
                {(photo) => (
                  <OmbraTrigger
                    itemId={photo.id}
                    payload={message.id}
                    class="block size-20 overflow-hidden rounded-md"
                  >
                    <img
                      src={photo.thumbSrc}
                      alt={photo.alt}
                      width={photo.width}
                      height={photo.height}
                      class="size-full object-cover"
                    />
                  </OmbraTrigger>
                )}
              </For>
            </li>
          )}
        </For>
      </ol>
      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent data-slot="ombra-viewer">
          <SolidPayloadTitle />
          <OmbraCounter class="p-3 font-mono text-xs" />
          <div class="min-h-0 flex-1">
            <OmbraSlides>
              {(_index, itemId) => (
                <OmbraSlide itemId={itemId}>
                  <OmbraMedia width={byId.get(itemId)?.width} height={byId.get(itemId)?.height}>
                    <img
                      src={byId.get(itemId)?.src}
                      alt={byId.get(itemId)?.alt}
                      width={byId.get(itemId)?.width}
                      height={byId.get(itemId)?.height}
                      draggable="false"
                    />
                  </OmbraMedia>
                </OmbraSlide>
              )}
            </OmbraSlides>
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
