import type { Metadata } from "next";

import { troubleshooting } from "../../../lib/concern-guides";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${troubleshooting.title} — Ombra`,
  description: troubleshooting.description,
};

export default function TroubleshootingPage() {
  return <GuidePage guide={troubleshooting} />;
}
