"use client";

import { OmbraGallery, OmbraGalleryTile } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

import { landscapes } from "./landscapes";

function landscape(id: string): OmbraGalleryItem {
  const photo = landscapes.find((entry) => entry.id === id);

  if (!photo) throw new Error(`No landscape with the ID ${id}`);

  return { ...photo, frame: "1 / 1" };
}

type Message = {
  id: string;
  from: "me" | "them";
  text: string;
  photos: readonly OmbraGalleryItem[];
};

const messages: readonly Message[] = [
  {
    id: "m1",
    from: "them",
    text: "Made it over the pass.",
    photos: ["road", "cliffs"].map(landscape),
  },
  { id: "m2", from: "me", text: "That road! Did you reach the lake?", photos: [] },
  {
    id: "m3",
    from: "them",
    text: "This morning. Nobody else there.",
    photos: ["boats", "dock"].map(landscape),
  },
  { id: "m4", from: "me", text: "Fog here all day, so here is fog.", photos: [landscape("fog")] },
  {
    id: "m5",
    from: "them",
    text: "Fair. Last night was clear, at least.",
    photos: ["night", "valley", "shore"].map(landscape),
  },
];

// One viewer for the whole conversation, in the order the photos were sent.
const items = messages.flatMap((message) => message.photos);

export function ChatAttachments() {
  return (
    <OmbraGallery items={items} thumbnails={false}>
      {/* `flex-col-reverse` starts the scroll at the newest message, as a chat does. */}
      <div className="flex h-[26rem] flex-col-reverse overflow-y-auto overscroll-contain rounded-xl border bg-muted/40 p-3">
        <ol aria-label="Messages" className="flex flex-col gap-3">
          {messages.map((message) => (
            // The bubble holds the message's photos above its text.
            <li
              key={message.id}
              className={`flex max-w-[80%] flex-col gap-1 rounded-2xl p-1 text-sm ${
                message.from === "me"
                  ? "self-end bg-foreground text-background"
                  : "self-start bg-background text-foreground"
              }`}
            >
              <Attachments photos={message.photos} />
              {/* With photos, the text wraps to their width rather than widening the bubble. */}
              <p className={`px-2 py-1 ${message.photos.length > 0 ? "w-0 min-w-full" : ""}`}>
                {message.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </OmbraGallery>
  );
}

/** The attachment grid for one, two and three photos. It narrows with a narrow bubble. */
const grids = ["w-48 grid-cols-1", "w-48 grid-cols-2", "w-60 grid-cols-3"] as const;

/** One photo fills the bubble; two or three share it in a row of squares. */
function Attachments({ photos }: { photos: readonly OmbraGalleryItem[] }) {
  if (photos.length === 0) return null;

  return (
    <div className={`grid max-w-full gap-1 ${grids[photos.length - 1]}`}>
      {photos.map((photo) => (
        <OmbraGalleryTile
          key={photo.id}
          item={photo}
          sizes="12rem"
          className={`rounded-xl ${photos.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}
        />
      ))}
    </div>
  );
}
