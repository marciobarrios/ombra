import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";

import { Album } from "../../../../examples/album";
import { BentoAndMosaic } from "../../../../examples/bento-and-mosaic";
import { ControlledLightbox } from "../../../../examples/controlled";
import { CroppedThumbnails } from "../../../../examples/cropped-thumbnails";
import { CustomChrome } from "../../../../examples/custom-chrome";
import { FullGallery } from "../../../../examples/full-gallery";
import { JsxChanges } from "../../../../examples/jsx-changes";
import { LiveFeed } from "../../../../examples/live-feed";
import { LoadMore } from "../../../../examples/load-more";
import { MinimalLightbox } from "../../../../examples/minimal-lightbox";
import { ReducedMotion } from "../../../../examples/reduced-motion";
import { SingleImage } from "../../../../examples/single-image";
import { ThumbnailsAndCaptions } from "../../../../examples/thumbnails-and-captions";
import { VideoGallery } from "../../../../examples/video-gallery";
import { exampleGuide, exampleNames } from "../../../../lib/guides";
import { GuidePage } from "../../guide-page";

type ExamplePageProps = PageProps<"/docs/examples/[example]">;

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
  ["load-more", LoadMore],
  ["live-feed", LiveFeed],
  ["reduced-motion", ReducedMotion],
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
