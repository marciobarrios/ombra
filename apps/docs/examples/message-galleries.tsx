"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { OmbraCounter, OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
  OmbraTitle,
} from "@/components/ombra/ombra-dialog";
import { OmbraHistory } from "@/components/ombra/ombra-history";
import { OmbraRoot, useOmbraPayload, useOmbraState } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { landscapes } from "./landscapes";
import type { Photo } from "./photos";

/** A photo sent in a message. Its ID is unique across the whole chat, not only the message. */
type Attachment = { id: string; photo: Photo };

type Message = {
  id: string;
  from: "me" | "them";
  text: string;
  attachments: readonly Attachment[];
};

const lines = [
  "Made it over the pass.",
  "That road! Did you reach the lake?",
  "This morning. Nobody else there.",
  "Fog here all day.",
  "Last night was clear, at least.",
  "Sending the rest now.",
];

// A long conversation: 200 messages, and every third one carries one to three photos.
const messages: readonly Message[] = Array.from({ length: 200 }, (_, at) => {
  const id = `m${at + 1}`;
  const count = at % 3 === 0 ? 3 - (at % 9) / 3 : 0;

  const attachments = Array.from({ length: count }, (_, slot) => {
    const photo = landscapes[(at + slot) % landscapes.length]!;

    return { id: `${id}-${photo.id}`, photo };
  });

  return { id, from: at % 2 === 0 ? "them" : "me", text: lines[at % lines.length]!, attachments };
});

const byId = new Map(messages.map((message) => [message.id, message]));

/** The photos of the message a trigger carried, which is all the viewer moves through. */
function attachmentsOf(messageId: string | null): readonly Attachment[] {
  return (messageId === null ? undefined : byId.get(messageId))?.attachments ?? [];
}

export function MessageGalleries() {
  return (
    // One root for the whole chat. Each trigger carries its message's ID as the payload, and
    // the root builds that message's collection from it.
    <OmbraRoot itemIds={(messageId) => attachmentsOf(messageId).map((attachment) => attachment.id)}>
      {/* `flex-col-reverse` starts the scroll at the newest message, as a chat does. */}
      <div className="flex h-[26rem] flex-col-reverse overflow-y-auto overscroll-contain rounded-xl border bg-muted/40 p-3">
        <ol aria-label="Messages" className="flex flex-col gap-3">
          {messages.map((message) => (
            <Bubble key={message.id} message={message} />
          ))}
        </ol>
      </div>
      <Viewer />
      {/* Back closes the viewer, and Forward opens the same message's photos again. */}
      <OmbraHistory />
    </OmbraRoot>
  );
}

/** One message. It reads nothing from the root, so opening and swiping never render it again. */
function Bubble({ message }: { message: Message }) {
  const { attachments } = message;

  return (
    <li
      className={`flex max-w-[80%] flex-col gap-1 rounded-2xl p-1 text-sm ${
        message.from === "me"
          ? "self-end bg-foreground text-background"
          : "self-start bg-background text-foreground"
      }`}
    >
      {attachments.length > 0 ? (
        <div
          className={`grid max-w-full gap-1 ${attachments.length === 1 ? "w-48" : attachments.length === 2 ? "w-48 grid-cols-2" : "w-60 grid-cols-3"}`}
        >
          {attachments.map(({ id, photo }) => (
            <OmbraTrigger
              key={id}
              itemId={id}
              payload={message.id}
              className={`block overflow-hidden rounded-xl ${attachments.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}
            >
              <img
                src={photo.thumbSrc}
                srcSet={photo.srcSet}
                sizes="12rem"
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                className="size-full object-cover"
              />
            </OmbraTrigger>
          ))}
        </div>
      ) : null}
      {/* With photos, the text wraps to their width rather than widening the bubble. */}
      <p className={`px-2 py-1 ${attachments.length > 0 ? "w-0 min-w-full" : ""}`}>
        {message.text}
      </p>
    </li>
  );
}

const button = "rounded-full p-2 disabled:opacity-40";

/** The viewer renders the slides of the message whose photo was pressed. */
function Viewer() {
  const attachments = attachmentsOf(useOmbraPayload());
  const { activeId } = useOmbraState();
  const active = attachments.find((attachment) => attachment.id === activeId);

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent>
        <OmbraTitle className="sr-only">{active?.photo.alt ?? "Photo"}</OmbraTitle>
        <OmbraChrome>
          <header className="flex items-center justify-between gap-3 p-3">
            <OmbraCounter className="px-2 font-mono text-xs text-(--ombra-ink)/70 tabular-nums" />
            <OmbraClose aria-label="Close" className={button}>
              <X aria-hidden="true" className="size-5" />
            </OmbraClose>
          </header>
        </OmbraChrome>
        <div className="min-h-0 flex-1">
          <OmbraSlides aria-label="Photos in this message">
            {attachments.map(({ id, photo }, at) => (
              <OmbraSlide key={id} itemId={id} aria-label={`${at + 1} of ${attachments.length}`}>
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
