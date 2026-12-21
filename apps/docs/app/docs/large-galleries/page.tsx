import type { Metadata } from "next";

import { largeGalleries } from "../../../lib/concern-guides";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${largeGalleries.title} — Ombra`,
  description: largeGalleries.description,
};

export default function LargeGalleriesPage() {
  return <GuidePage guide={largeGalleries} />;
}
