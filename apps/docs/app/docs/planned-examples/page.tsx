import type { Metadata } from "next";

import { plannedExamples } from "../../../lib/guides";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${plannedExamples.title} — Ombra`,
  description: plannedExamples.description,
};

export default function PlannedExamplesPage() {
  return <GuidePage guide={plannedExamples} />;
}
