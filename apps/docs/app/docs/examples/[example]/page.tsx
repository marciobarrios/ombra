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
import { MinimalLightbox } from "../../../../examples/minimal-lightbox";
import { SingleImage } from "../../../../examples/single-image";
import { ThumbnailsAndCaptions } from "../../../../examples/thumbnails-and-captions";
import { VideoGallery } from "../../../../examples/video-gallery";
import { exampleGuide, exampleNames } from "../../../../lib/guides";
import { GuidePage } from "../../guide-page";

type ExamplePageProps = PageProps<"/docs/examples/[example]">;

/** The live demo for each example, rendered from the file the page lists. */
function demoFor(example: string): ComponentType | undefined {
  switch (example) {
    case "minimal":
      return MinimalLightbox;
    case "full-gallery":
      return FullGallery;
    case "album":
      return Album;
    case "jsx-changes":
      return JsxChanges;
    case "controlled":
      return ControlledLightbox;
    case "video":
      return VideoGallery;
    case "single-image":
      return SingleImage;
    case "cropped-thumbnails":
      return CroppedThumbnails;
    case "bento-and-mosaic":
      return BentoAndMosaic;
    case "custom-chrome":
      return CustomChrome;
    case "thumbnails-and-captions":
      return ThumbnailsAndCaptions;
    default:
      return undefined;
  }
}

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
  const Demo = demoFor(example);

  if (!guide || !Demo) notFound();

  return <GuidePage guide={guide} demo={<Demo />} />;
}
