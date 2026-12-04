import type { ReactNode } from "react";

import { DocsPager } from "./docs-pager";
import { OnThisPage } from "./on-this-page";
import type { TocEntry } from "./on-this-page";

/**
 * A docs page: its title, its content, the previous and next pages under it, and its sections
 * beside it on wide screens. The title names the `main` landmark, so it stays distinct from a
 * framed demo page's own `main` (the modal routes example).
 */
export function DocsArticle({
  path,
  title,
  toc,
  children,
}: {
  path: string;
  title: string;
  toc: readonly TocEntry[];
  children: ReactNode;
}) {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,48rem)_11rem] xl:justify-between xl:gap-12">
      <main aria-labelledby="page-title" className="max-w-3xl min-w-0">
        <p className="font-display text-sm tracking-[0.22em] text-brand">DOCS</p>
        <h1
          id="page-title"
          className="font-display mt-4 text-4xl leading-none break-words sm:text-5xl"
        >
          {title}
        </h1>
        {children}
        <DocsPager path={path} />
      </main>
      <OnThisPage entries={toc} />
    </div>
  );
}
