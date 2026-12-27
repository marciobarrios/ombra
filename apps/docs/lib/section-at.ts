import type { NavSection } from "./navigation";

/**
 * The section a page belongs to. The docs home belongs to none. It is apart from
 * `navigation.ts` so a client component can use it without the guides.
 */
export function sectionAt(sections: readonly NavSection[], path: string): NavSection | undefined {
  return sections.find((section) =>
    section.groups.some((group) => group.entries.some((entry) => entry.path === path)),
  );
}
