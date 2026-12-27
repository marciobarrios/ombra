import Link from "next/link";

import { docsSections } from "../../lib/navigation";
import { searchIndex } from "../../lib/search";
import { ThemeControl } from "../theme-control";
import { DocsMenu } from "./docs-menu";
import { DocsSearch } from "./docs-search";
import { DocsSidebar } from "./docs-sidebar";
import { SectionTabs } from "./section-tabs";

const containerClassName = "mx-auto w-full max-w-[90rem] px-5 sm:px-8";

export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  const sections = docsSections();

  return (
    <>
      <header
        data-docs-header=""
        className="sticky top-0 z-30 border-b border-foreground/10 bg-background"
      >
        <div className={`${containerClassName} flex h-14 items-center gap-6 lg:h-16`}>
          <nav aria-label="Site" className="flex h-full items-center gap-5">
            <Link
              href="/"
              className="rounded-sm text-xl font-medium tracking-[-0.04em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Ombra
            </Link>
            <Link
              href="/docs"
              className="rounded-sm text-[0.9375rem] text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand lg:hidden"
            >
              Docs
            </Link>
          </nav>
          <SectionTabs sections={sections} />
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <DocsSearch groups={searchIndex()} />
            <ThemeControl />
          </div>
        </div>
        <DocsMenu sections={sections} />
      </header>
      <div className={`${containerClassName} flex-1 pt-8 pb-20 lg:flex lg:gap-12 lg:pt-12`}>
        <DocsSidebar sections={sections} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
