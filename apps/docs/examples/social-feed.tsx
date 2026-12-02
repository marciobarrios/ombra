"use client";

import { OmbraBento } from "@/components/ombra/ombra-bento";
import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

import { landscapes } from "./landscapes";

function landscape(id: string): OmbraGalleryItem {
  const photo = landscapes.find((entry) => entry.id === id);

  if (!photo) throw new Error(`No landscape with the ID ${id}`);

  return { ...photo, frame: `${photo.width} / ${photo.height}` };
}

type Post = {
  id: string;
  author: string;
  posted: string;
  text: string;
  photos: readonly OmbraGalleryItem[];
};

const posts: readonly Post[] = [
  {
    id: "p1",
    author: "Noa Lind",
    posted: "2 h",
    text: "Up before the sun for this. Worth every step.",
    photos: ["ridge", "valley", "night"].map(landscape),
  },
  {
    id: "p2",
    author: "Ravi Okafor",
    posted: "5 h",
    text: "Found the bridge. Did not look down.",
    photos: [landscape("falls")],
  },
  {
    id: "p3",
    author: "Mei Tanaka",
    posted: "1 d",
    text: "A slow weekend at the lake.",
    photos: ["boats", "dock", "shore", "fog", "forest", "meadow"].map(landscape),
  },
];

export function SocialFeed() {
  return (
    <ul aria-label="Posts" className="flex max-w-md flex-col gap-6">
      {posts.map((post) => (
        <li key={post.id} className="flex flex-col gap-2">
          <p className="text-sm">
            <span className="font-semibold">{post.author}</span>{" "}
            <span className="text-muted-foreground">· {post.posted}</span>
          </p>
          <p className="text-sm">{post.text}</p>
          {/* Each post is a gallery of its own: its viewer moves through its photos only. */}
          <OmbraGallery items={post.photos}>
            {/* Up to four tiles; past that, the fourth reads "+N" and opens the rest. */}
            <OmbraBento max={4} />
          </OmbraGallery>
        </li>
      ))}
    </ul>
  );
}
