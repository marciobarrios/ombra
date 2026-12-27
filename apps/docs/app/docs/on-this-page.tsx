"use client";

import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import { atPageEnd, lastAbove, subscribeToReading } from "./reading-position";

export type TocEntry = { id: string; title: string; children?: readonly TocEntry[] };

/** How far below the top of the viewport a heading counts as the one being read. */
const READING_LINE_PX = 140;

/** How much of a list that scrolls stays visible around the current entry. */
const EDGE_PX = 64;

/**
 * The heading being read and the last one on screen, as one string so the snapshot is stable.
 * At the page's end the last heading is the current one, so a short final section can be it.
 */
function readingRange(ids: readonly string[]): string {
  const last = lastAbove(ids, window.innerHeight * 0.85) ?? "";
  const current = atPageEnd() ? last : (lastAbove(ids, READING_LINE_PX) ?? "");

  return `${current} ${last}`;
}

function serverRange(): string {
  return "";
}

function flatten(entries: readonly TocEntry[]): string[] {
  return entries.flatMap((entry) => [entry.id, ...flatten(entry.children ?? [])]);
}

function TocLink({
  entry,
  current,
  nested = false,
}: {
  entry: TocEntry;
  current: string;
  nested?: boolean;
}) {
  const active = entry.id === current;

  return (
    <a
      href={`#${entry.id}`}
      aria-current={active ? "location" : undefined}
      className={`block py-1.5 text-sm leading-5 break-words transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
        nested ? "pl-7" : "pl-4"
      } ${active ? "font-medium text-foreground" : "text-foreground/70 hover:text-foreground"}`}
    >
      {entry.title}
    </a>
  );
}

/**
 * The page's sections, beside it on wide screens. The one being read is marked, and shows the
 * parts inside it. The bar at the side spans the sections on screen and slides with them.
 */
export function OnThisPage({ entries }: { entries: readonly TocEntry[] }) {
  const key = flatten(entries).join(" ");
  const snapshot = useCallback(() => readingRange(key.split(" ")), [key]);
  const range = useSyncExternalStore(subscribeToReading, snapshot, serverRange);
  const [current = "", last = ""] = range.split(" ");
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const frame = nav.current;
    const bar = list.current;

    if (!frame || !bar || !current) return;

    const linkTo = (id: string) => bar.querySelector(`a[href="#${CSS.escape(id)}"]`);
    const start = linkTo(current);

    if (!start) return;

    // The last section on screen may be folded away, inside another section.
    const top = bar.getBoundingClientRect().top;
    const from = start.getBoundingClientRect();
    const to = (linkTo(last) ?? start).getBoundingClientRect();

    bar.style.setProperty("--toc-top", `${from.top - top}px`);
    bar.style.setProperty("--toc-height", `${Math.max(from.height, to.bottom - from.top)}px`);

    const box = frame.getBoundingClientRect();
    const above = from.top - box.top - EDGE_PX;
    const below = from.bottom - box.bottom + EDGE_PX;

    if (above < 0) frame.scrollTop += above;
    else if (below > 0) frame.scrollTop += below;
  }, [current, last]);

  if (entries.length < 2) return null;

  return (
    <nav
      ref={nav}
      aria-labelledby="on-this-page"
      className="sticky top-16 -mt-12 hidden max-h-[calc(100dvh-4rem)] w-52 shrink-0 self-start overflow-y-auto overscroll-contain pt-12 pb-10 [scrollbar-width:thin] xl:block"
    >
      <p id="on-this-page" className="text-sm font-medium">
        On this page
      </p>
      <ul
        ref={list}
        className="relative mt-3 flex flex-col before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-foreground/10 after:absolute after:top-(--toc-top,0) after:left-0 after:h-(--toc-height,0) after:w-0.5 after:bg-brand after:transition-[top,height] after:duration-300 after:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:after:transition-none"
      >
        {entries.map((entry) => {
          const children = entry.children ?? [];
          const open = entry.id === current || children.some((child) => child.id === current);

          return (
            <li key={entry.id}>
              <TocLink entry={entry} current={current} />
              {open && children.length > 0 ? (
                <ul>
                  {children.map((child) => (
                    <li key={child.id}>
                      <TocLink entry={child} current={current} nested />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
