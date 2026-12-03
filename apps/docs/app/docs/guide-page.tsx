import type { ReactNode } from "react";

import { exampleSource, guideMarkdownPath, guidePath, sourceFiles } from "../../lib/guides";
import type { Guide, GuideBlock } from "../../lib/guides";
import { ApiPartView } from "./api-part";
import { CodeBlock, CodePre, HighlightedCode, panelClassName, panelHeaderClassName } from "./code";
import { DemoFrame } from "./demo-frame";
import { DocsArticle } from "./docs-article";
import { Inline } from "./inline";
import { ItemInstall } from "./item-install";
import { PageActions } from "./page-actions";

function Block({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case "text":
      return (
        <p className="leading-7 text-foreground/80">
          <Inline text={block.text} />
        </p>
      );
    case "list":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-5 leading-7 text-foreground/80 marker:text-foreground/40">
          {block.items.map((item) => (
            <li key={item}>
              <Inline text={item} />
            </li>
          ))}
        </ul>
      );
    case "tree":
      return (
        <div className={panelClassName}>
          <CodePre>{block.text}</CodePre>
        </div>
      );
    case "file":
      return (
        <CodeBlock
          code={exampleSource(block.file)}
          // TSX highlighting covers plain TypeScript too.
          lang="tsx"
          title={block.title ?? block.file}
        />
      );
    case "install":
      return <ItemInstall item={block.item} />;
    case "api":
      return <ApiPartView part={block.part} />;
    case "code":
      return <CodeBlock code={block.text} lang={block.lang} title={block.title} />;
  }
}

/** The live demo. When the guide lists its source, a switch shows those files in its place. */
function Demo({ guide, demo }: { guide: Guide; demo: ReactNode }) {
  const files = sourceFiles(guide);

  if (files.length === 0) return <div className={`${panelClassName} p-4 sm:p-6`}>{demo}</div>;

  return (
    <DemoFrame
      demo={demo}
      className={panelClassName}
      headerClassName={panelHeaderClassName}
      files={files.map((block) => {
        const text = exampleSource(block.file);

        return {
          name: block.title ?? block.file,
          text,
          // TSX highlighting covers plain TypeScript too.
          code: <HighlightedCode code={text} lang="tsx" />,
        };
      })}
    />
  );
}

/** A guide: title, description, an optional live demo, then its sections. */
export function GuidePage({ guide, demo }: { guide: Guide; demo?: ReactNode }) {
  return (
    <DocsArticle path={guidePath(guide)} toc={guide.sections}>
      <p className="font-display text-sm tracking-[0.22em] text-brand">DOCS</p>
      <h1 className="font-display mt-4 text-4xl leading-none break-words sm:text-5xl">
        {guide.title}
      </h1>
      <p className="mt-6 text-lg leading-8 text-foreground/80">{guide.description}</p>
      <PageActions markdown={guideMarkdownPath(guide)} />
      {demo ? (
        <section aria-labelledby="demo" className="mt-10">
          <h2 id="demo" className="sr-only">
            Demo
          </h2>
          <Demo guide={guide} demo={demo} />
        </section>
      ) : null}
      {guide.sections.map((section) => (
        <section key={section.id} aria-labelledby={section.id} className="mt-14">
          <h2 id={section.id} className="font-display scroll-mt-8 text-2xl">
            {section.title}
          </h2>
          <div className="mt-5 flex flex-col gap-5">
            {section.blocks.map((block, index) => (
              <Block key={index} block={block} />
            ))}
          </div>
        </section>
      ))}
    </DocsArticle>
  );
}
