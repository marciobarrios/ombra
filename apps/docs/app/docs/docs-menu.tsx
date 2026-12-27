"use client";

import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import type { NavSection } from "../../lib/navigation";
import { sectionAt } from "../../lib/section-at";
import { NavLinks } from "./nav-links";

const summaryClassName =
  "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden";

const chevronClassName =
  "size-4 shrink-0 text-foreground/70 transition-transform motion-reduce:transition-none";

/**
 * The docs menu on narrow screens: a row under the header that says where you are and stays on
 * screen as you scroll. It opens every section, with yours unfolded, and closes once you pick
 * a page.
 */
export function DocsMenu({ sections }: { sections: readonly NavSection[] }) {
  const current = usePathname();
  const section = sectionAt(sections, current);
  const menu = useRef<HTMLDetailsElement>(null);

  const page = section?.groups
    .flatMap((group) => group.entries)
    .find((entry) => entry.path === current)?.title;

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [current]);

  return (
    <details ref={menu} className="group/menu border-t border-foreground/10 lg:hidden">
      <summary className={`${summaryClassName} px-5 sm:px-8`}>
        <span className="min-w-0 truncate">
          <span className="text-foreground/70">{section?.title ?? "Menu"}</span>
          {page && page !== section?.title ? (
            <span className="ml-2 font-medium">{page}</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`${chevronClassName} group-open/menu:rotate-180`}
        />
      </summary>
      <nav
        aria-label="Docs"
        className="max-h-[calc(100dvh-6.5rem)] overflow-y-auto overscroll-contain border-t border-foreground/10 px-2 pb-6 sm:px-5"
      >
        {sections.map((entry) => (
          <details
            // A new page starts with its own section open and the others folded.
            key={`${entry.id} ${current}`}
            open={entry === section}
            className="group/section border-b border-foreground/10"
          >
            <summary className={`${summaryClassName} px-3 text-base font-medium`}>
              {entry.title}
              <ChevronDown
                aria-hidden="true"
                className={`${chevronClassName} group-open/section:rotate-180`}
              />
            </summary>
            <div className="pt-1 pb-5">
              <NavLinks groups={entry.groups} current={current} idPrefix="docs-menu" />
            </div>
          </details>
        ))}
      </nav>
    </details>
  );
}
