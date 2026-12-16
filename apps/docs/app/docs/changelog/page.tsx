import type { Metadata } from "next";

import { changelog } from "../../../lib/upgrading";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${changelog.title} — Ombra`,
  description: changelog.description,
};

export default function ChangelogPage() {
  return <GuidePage guide={changelog} />;
}
