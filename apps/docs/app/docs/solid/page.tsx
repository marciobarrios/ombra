import type { Metadata } from "next";

import { solid } from "../../../lib/solid";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${solid.title} — Ombra`,
  description: solid.description,
};

export default function SolidPage() {
  return <GuidePage guide={solid} />;
}
