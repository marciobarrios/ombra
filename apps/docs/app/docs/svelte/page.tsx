import type { Metadata } from "next";

import { svelte } from "../../../lib/svelte";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${svelte.title} — Ombra`,
  description: svelte.description,
};

export default function SveltePage() {
  return <GuidePage guide={svelte} />;
}
