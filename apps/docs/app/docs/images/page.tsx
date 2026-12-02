import type { Metadata } from "next";

import { images } from "../../../lib/concern-guides";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${images.title} — Ombra`,
  description: images.description,
};

export default function ImagesPage() {
  return <GuidePage guide={images} />;
}
