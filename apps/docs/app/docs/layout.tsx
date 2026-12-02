import Link from "next/link";

import { docsNavigation } from "../../lib/navigation";
import { searchIndex } from "../../lib/search";
import { ThemeControl } from "../theme-control";
import { DocsSearch } from "./docs-search";
import { DocsSidebar } from "./docs-sidebar";

const topLinkClassName =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-6 pt-12 pb-16 xl:max-w-7xl">
      <header className="mb-10 flex items-center justify-between gap-3 sm:gap-5">
        <nav aria-label="Site" className="flex flex-wrap gap-x-4 gap-y-2 text-sm sm:gap-x-5">
          <Link href="/" className={topLinkClassName}>
            Ombra
          </Link>
          <Link href="/docs" className={topLinkClassName}>
            Docs
          </Link>
          <Link href="/spike" className={topLinkClassName}>
            Spike
          </Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <DocsSearch groups={searchIndex()} />
          <ThemeControl />
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14">
        <DocsSidebar groups={docsNavigation()} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
