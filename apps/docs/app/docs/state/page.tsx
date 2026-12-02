import type { Metadata } from "next";

import { stateAndLifecycle } from "../../../lib/concern-guides";
import { GuidePage } from "../guide-page";

export const metadata: Metadata = {
  title: `${stateAndLifecycle.title} — Ombra`,
  description: stateAndLifecycle.description,
};

export default function StatePage() {
  return <GuidePage guide={stateAndLifecycle} />;
}
