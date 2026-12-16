import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";

import { Album } from "../../../../examples/album";
import { Article } from "../../../../examples/article";
import { BentoAndMosaic } from "../../../../examples/bento-and-mosaic";
import { ChatAttachments } from "../../../../examples/chat-attachments";
import { ControlledLightbox } from "../../../../examples/controlled";
import { CroppedThumbnails } from "../../../../examples/cropped-thumbnails";
import { CustomChrome } from "../../../../examples/custom-chrome";
import { EndlessFeed } from "../../../../examples/endless-feed";
import { FullGallery } from "../../../../examples/full-gallery";
import { JsxChanges } from "../../../../examples/jsx-changes";
import { Listing } from "../../../../examples/listing";
import { LiveFeed } from "../../../../examples/live-feed";
import { MessageGalleries } from "../../../../examples/message-galleries";
import { LoadMore } from "../../../../examples/load-more";
import { MinimalLightbox } from "../../../../examples/minimal-lightbox";
import { OutsideControls } from "../../../../examples/outside-controls";
import { ProductGallery } from "../../../../examples/product-gallery";
import { ReducedMotion } from "../../../../examples/reduced-motion";
import { SingleImage } from "../../../../examples/single-image";
import { SocialFeed } from "../../../../examples/social-feed";
import { ThumbnailsAndCaptions } from "../../../../examples/thumbnails-and-captions";
import { VideoGallery } from "../../../../examples/video-gallery";
import { ViewAllPhotos } from "../../../../examples/view-all-photos";
import { VirtualizedFeed } from "../../../../examples/virtualized-feed";
import { exampleGuide, exampleNames } from "../../../../lib/guides";
import { linkClassName } from "../../code";
import { GuidePage } from "../../guide-page";

type ExamplePageProps = PageProps<"/docs/examples/[example]">;

/**
 * The modal routes example is a folder of routes, at `/examples/modal-routes` outside the docs
 * layout, so its page frames them.
 */
function ModalRoutesDemo() {
  return (
    <div className="flex flex-col gap-3">
      <iframe
        src="/examples/modal-routes"
        title="Next.js modal routes demo"
        loading="lazy"
        className="h-96 w-full rounded-md sm:h-80"
      />
      <a href="/examples/modal-routes" target="_blank" className={`text-sm ${linkClassName}`}>
        Open the demo in its own tab to see the URL change
      </a>
    </div>
  );
}

/** The live demo for each example, rendered from the file the page lists. */
const demos = new Map<string, ComponentType>([
  ["minimal", MinimalLightbox],
  ["full-gallery", FullGallery],
  ["album", Album],
  ["jsx-changes", JsxChanges],
  ["controlled", ControlledLightbox],
  ["video", VideoGallery],
  ["single-image", SingleImage],
  ["cropped-thumbnails", CroppedThumbnails],
  ["bento-and-mosaic", BentoAndMosaic],
  ["custom-chrome", CustomChrome],
  ["thumbnails-and-captions", ThumbnailsAndCaptions],
  ["view-all-photos", ViewAllPhotos],
  ["outside-controls", OutsideControls],
  ["modal-routes", ModalRoutesDemo],
  ["load-more", LoadMore],
  ["live-feed", LiveFeed],
  ["virtualized-feed", VirtualizedFeed],
  ["message-galleries", MessageGalleries],
  ["endless-feed", EndlessFeed],
  ["reduced-motion", ReducedMotion],
  ["product-gallery", ProductGallery],
  ["chat-attachments", ChatAttachments],
  ["article", Article],
  ["listing", Listing],
  ["social-feed", SocialFeed],
]);

export function generateStaticParams() {
  return exampleNames().map((example) => ({ example }));
}

export async function generateMetadata({ params }: ExamplePageProps): Promise<Metadata> {
  const guide = exampleGuide((await params).example);

  if (!guide) return {};

  return { title: `${guide.title} — Ombra`, description: guide.description };
}

export default async function ExamplePage({ params }: ExamplePageProps) {
  const { example } = await params;
  const guide = exampleGuide(example);
  const Demo = demos.get(example);

  if (!guide || !Demo) notFound();

  return <GuidePage guide={guide} demo={<Demo />} />;
}
