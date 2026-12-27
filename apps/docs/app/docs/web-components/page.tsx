import type { Metadata } from "next";

import { webComponents } from "../../../lib/web-components";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${webComponents.title} — Ombra`,
  description: webComponents.description,
};

export default function WebComponentsPage() {
  return <GuidePage guide={webComponents} />;
}
