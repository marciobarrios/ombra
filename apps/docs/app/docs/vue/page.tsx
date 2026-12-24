import type { Metadata } from "next";

import { vue } from "../../../lib/vue";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${vue.title} — Ombra`,
  description: vue.description,
};

export default function VuePage() {
  return <GuidePage guide={vue} />;
}
