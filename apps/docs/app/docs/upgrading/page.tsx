import type { Metadata } from "next";

import { upgrading } from "../../../lib/upgrading";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${upgrading.title} — Ombra`,
  description: upgrading.description,
};

export default function UpgradingPage() {
  return <GuidePage guide={upgrading} />;
}
