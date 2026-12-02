import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

import { docsNavigation } from "../../lib/navigation";
import type { NavEntry } from "../../lib/navigation";

function PagerLink({ entry, direction }: { entry: NavEntry; direction: "previous" | "next" }) {
  const next = direction === "next";
  const Arrow = next ? ArrowRight : ArrowLeft;

  return (
    <Link
      href={entry.path}
      rel={direction === "next" ? "next" : "prev"}
      className={`group flex flex-col gap-1 rounded-xl border border-foreground/10 p-4 transition-colors hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
        next ? "items-end text-right sm:col-start-2" : "items-start"
      }`}
    >
      <span className="flex items-center gap-1.5 text-xs text-foreground/70">
        {next ? null : <Arrow aria-hidden="true" className="size-3.5" />}
        {next ? "Next" : "Previous"}
        {next ? <Arrow aria-hidden="true" className="size-3.5" /> : null}
      </span>
      <span className="font-medium">{entry.title}</span>
    </Link>
  );
}

/** The pages before and after this one, in the sidebar's reading order. */
export function DocsPager({ path }: { path: string }) {
  const entries = docsNavigation().flatMap((group) => group.entries);
  const index = entries.findIndex((entry) => entry.path === path);

  if (index < 0) return null;

  const previous = entries[index - 1];
  const next = entries[index + 1];

  return (
    <nav
      aria-label="Previous and next page"
      className="mt-20 grid gap-3 border-t border-foreground/10 pt-8 sm:grid-cols-2"
    >
      {previous ? <PagerLink entry={previous} direction="previous" /> : null}
      {next ? <PagerLink entry={next} direction="next" /> : null}
    </nav>
  );
}
