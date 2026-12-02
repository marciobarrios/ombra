"use client";

import { useCallback, useSyncExternalStore } from "react";

export type TocEntry = { id: string; title: string };

/** How far below the top of the viewport a heading counts as the one being read. */
const READING_LINE_PX = 120;

function subscribe(changed: () => void): () => void {
  const options = { passive: true };

  window.addEventListener("scroll", changed, options);
  window.addEventListener("resize", changed, options);
  window.addEventListener("hashchange", changed);

  return () => {
    window.removeEventListener("scroll", changed);
    window.removeEventListener("resize", changed);
    window.removeEventListener("hashchange", changed);
  };
}

/**
 * The last section whose heading has passed the reading line, or the last section once the
 * page is scrolled to its end, so a short final section can still be the current one.
 */
function sectionInView(ids: readonly string[]): string | null {
  const root = document.documentElement;
  const atEnd = Math.ceil(window.scrollY + window.innerHeight) >= root.scrollHeight - 2;

  if (atEnd) return ids.at(-1) ?? null;

  let current: string | null = ids[0] ?? null;

  for (const id of ids) {
    const heading = document.getElementById(id);

    if (heading && heading.getBoundingClientRect().top <= READING_LINE_PX) current = id;
  }

  return current;
}

function serverSection(): string | null {
  return null;
}

/** The page's sections, beside it on wide screens, with the one being read marked. */
export function OnThisPage({ entries }: { entries: readonly TocEntry[] }) {
  const key = entries.map((entry) => entry.id).join(" ");
  const snapshot = useCallback(() => sectionInView(key.split(" ")), [key]);
  const current = useSyncExternalStore(subscribe, snapshot, serverSection);

  if (entries.length < 2) return null;

  return (
    <nav
      aria-labelledby="on-this-page"
      className="sticky top-8 hidden max-h-[calc(100dvh-4rem)] self-start overflow-y-auto pb-8 xl:block"
    >
      <p
        id="on-this-page"
        className="font-display text-xs tracking-[0.18em] text-foreground/70 uppercase"
      >
        On this page
      </p>
      <ul className="mt-3 flex flex-col border-l border-foreground/10">
        {entries.map((entry) => {
          const active = entry.id === current;

          return (
            <li key={entry.id}>
              <a
                href={`#${entry.id}`}
                aria-current={active ? "location" : undefined}
                className={`-ml-px block border-l py-1.5 pl-3 text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "border-foreground font-medium text-foreground"
                    : "border-transparent text-foreground/70 hover:text-foreground"
                }`}
              >
                {entry.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
