"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { NavSection } from "../../lib/navigation";
import { sectionAt } from "../../lib/section-at";

/** The four parts of the docs, in the header on wide screens. */
export function SectionTabs({ sections }: { sections: readonly NavSection[] }) {
  const current = sectionAt(sections, usePathname());

  return (
    <nav aria-label="Docs sections" className="hidden h-full lg:block">
      <ul className="flex h-full gap-1">
        {sections.map((section) => {
          const active = section === current;

          return (
            <li key={section.id} className="h-full">
              <Link
                href={section.path}
                aria-current={active ? "true" : undefined}
                className={`relative flex h-full items-center px-3 text-[0.9375rem] transition-colors after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand ${
                  active
                    ? "font-medium text-foreground after:bg-brand"
                    : "text-foreground/70 hover:text-foreground"
                }`}
              >
                {section.title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
