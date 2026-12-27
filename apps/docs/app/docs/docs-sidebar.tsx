"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import type { NavSection } from "../../lib/navigation";
import { sectionAt } from "../../lib/section-at";
import { NavLinks } from "./nav-links";

/** How much of the list stays visible above and below the current page. */
const EDGE_PX = 96;

/**
 * The pages of the section being read, beside the page on wide screens. It scrolls itself so
 * the current page is always in view. The docs home has no section, and so no sidebar.
 */
export function DocsSidebar({ sections }: { sections: readonly NavSection[] }) {
  const current = usePathname();
  const section = sectionAt(sections, current);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const list = nav.current;
    const link = list?.querySelector("[aria-current=page]");

    if (!list || !link) return;

    // Not `scrollIntoView`, which would scroll the page too.
    const box = link.getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    const above = box.top - frame.top - EDGE_PX;
    const below = box.bottom - frame.bottom + EDGE_PX;

    if (above < 0) list.scrollTop += above;
    else if (below > 0) list.scrollTop += below;
  }, [current]);

  if (!section) return null;

  return (
    <nav
      ref={nav}
      aria-label={`${section.title} pages`}
      className="sticky top-16 -mt-12 -ml-3 hidden max-h-[calc(100dvh-4rem)] w-56 shrink-0 self-start overflow-y-auto overscroll-contain pt-12 pb-10 [scrollbar-width:thin] lg:block"
    >
      <NavLinks groups={section.groups} current={current} idPrefix="docs-sidebar" />
    </nav>
  );
}
