import type { ReactNode } from "react";

import { DocsPager } from "./docs-pager";
import { OnThisPage } from "./on-this-page";
import type { TocEntry } from "./on-this-page";

/**
 * A docs page: its title, its content, the previous and next pages under it, and its sections
 * beside it on wide screens. A page with no `toc` takes the whole width. The title names the
 * `main` landmark, so it stays distinct from a framed demo page's own `main` (the modal routes
 * example).
 */
export function DocsArticle({
  path,
  title,
  toc = [],
  children,
}: {
  path: string;
  title: string;
  toc?: readonly TocEntry[];
  children: ReactNode;
}) {
  return (
    <div className="xl:flex xl:justify-between xl:gap-12">
      <main
        aria-labelledby="page-title"
        className={`min-w-0 flex-1 ${toc.length > 0 ? "max-w-3xl" : ""}`}
      >
        <h1
          id="page-title"
          className="font-display text-4xl leading-[1.05] break-words sm:text-5xl"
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
