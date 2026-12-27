import Link from "next/link";

import type { NavGroup } from "../../lib/navigation";

/** A section's pages in their groups, with the page being read marked. */
export function NavLinks({
  groups,
  current,
  idPrefix,
}: {
  groups: readonly NavGroup[];
  current: string;
  idPrefix: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => {
        const labelId = `${idPrefix}-${group.id}`;

        return (
          <div key={group.id}>
            <p
              id={labelId}
              className={groups.length === 1 ? "sr-only" : "px-3 text-sm font-medium"}
            >
              {group.title}
            </p>
            <ul aria-labelledby={labelId} className="mt-1.5 flex flex-col">
              {group.entries.map((entry) => {
                const active = entry.path === current;

                return (
                  <li key={entry.path}>
                    <Link
                      href={entry.path}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-md px-3 py-2.5 text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:py-1.5 ${
                        active
                          ? "bg-foreground/[0.06] font-medium text-foreground"
                          : "text-foreground/70 hover:text-foreground"
                      }`}
                    >
                      {entry.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
