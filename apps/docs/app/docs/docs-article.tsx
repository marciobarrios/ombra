import type { ReactNode } from "react";

import { DocsPager } from "./docs-pager";
import { OnThisPage } from "./on-this-page";
import type { TocEntry } from "./on-this-page";

/**
 * A docs page: its content, the previous and next pages under it, and its sections beside it
 * on wide screens.
 */
export function DocsArticle({
  path,
  toc,
  children,
}: {
  path: string;
  toc: readonly TocEntry[];
  children: ReactNode;
}) {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,48rem)_11rem] xl:justify-between xl:gap-12">
      <main className="max-w-3xl min-w-0">
        {children}
        <DocsPager path={path} />
      </main>
      <OnThisPage entries={toc} />
    </div>
  );
}
