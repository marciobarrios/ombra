import type { Metadata } from "next";

import { examplesIndex, guideMarkdownPath, guidePath } from "../../../lib/guides";
import { DocsArticle } from "../docs-article";
import { ExampleCards } from "../example-cards";
import { PageActions } from "../page-actions";

export const metadata: Metadata = {
  title: `${examplesIndex.title} — Ombra`,
  description: examplesIndex.description,
};

export default function ExamplesPage() {
  return (
    <DocsArticle path={guidePath(examplesIndex)} title={examplesIndex.title}>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-pretty text-foreground/80">
        {examplesIndex.description}
      </p>
      <PageActions markdown={guideMarkdownPath(examplesIndex)} />
      <section aria-labelledby="building" className="mt-12">
        <h2 id="building" className="font-display mb-5 text-2xl sm:text-[1.75rem]">
          What are you building?
        </h2>
        <ExampleCards label="What are you building?" />
      </section>
    </DocsArticle>
  );
}
