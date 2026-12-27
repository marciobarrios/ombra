import type { ReactNode } from "react";

import { demoSource, exampleSource, guideMarkdownPath, guidePath } from "../../lib/guides";
import type { FileBlock, Guide, GuideBlock, GuideSection } from "../../lib/guides";
import { apiAnchor } from "../../lib/search";
import { ApiPartView } from "./api-part";
import { CodeBlock, CodePre, HighlightedCode, panelClassName, panelHeaderClassName } from "./code";
import { CodeTabs } from "./code-tabs";
import { DemoFrame } from "./demo-frame";
import { DocsArticle } from "./docs-article";
import { FrameworkNav } from "./framework-nav";
import { Inline } from "./inline";
import { ItemInstall } from "./item-install";
import { PageActions } from "./page-actions";
import type { TocEntry } from "./on-this-page";
import { PromptPanel } from "./prompt-panel";

/** An example file's name and text. TSX highlighting covers plain TypeScript too. */
export function fileLanguage(file: string) {
  const [, extension] = file.split(".");

  switch (extension) {
    case "svelte":
    case "vue":
    case "astro":
    case "html":
      return extension;
    default:
      return "tsx";
  }
}

function fileCode(block: FileBlock) {
  return {
    title: block.title ?? block.file,
    code: exampleSource(block.file),
    lang: fileLanguage(block.file),
  } as const;
}

/** The demo's code view stays about as tall as a demo. */
const demoCodeHeight = "max-h-[32rem] overflow-y-auto";

export function Block({ block }: { block: GuideBlock }) {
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
      return <CodeBlock {...fileCode(block)} />;
    case "install":
      return <ItemInstall item={block.item} layer={block.layer} />;
    case "prompt":
      return (
        <PromptPanel
          prompt={block.prompt}
          className={panelClassName}
          headerClassName={panelHeaderClassName}
        />
      );
    case "walk":
      return (
        <>
          <CodeBlock code={exampleSource(block.file)} lang="tsx" title={block.title} />
          <Block
            block={{
              kind: "list",
              items: block.steps.map((step) => `**${step.title}**: ${step.text}`),
            }}
          />
        </>
      );
    case "api":
      return <ApiPartView part={block.part} />;
    case "code":
      return <CodeBlock code={block.text} lang={block.lang} title={block.title} />;
  }
}

/** The live demo. When the guide lists its source, a switch shows those files in its place. */
function Demo({ blocks, demo }: { blocks: readonly FileBlock[]; demo: ReactNode }) {
  const files = blocks.map(fileCode);
  const only = files.length === 1 ? files[0] : undefined;

  if (files.length === 0) return <div className={`${panelClassName} p-4 sm:p-6`}>{demo}</div>;

  return (
    <DemoFrame
      demo={demo}
      className={panelClassName}
      headerClassName={panelHeaderClassName}
      code={
        only ? (
          <CodeBlock {...only} className="" scrollClassName={demoCodeHeight} />
        ) : (
          <CodeTabs
            label="Files"
            headerClassName={panelHeaderClassName}
            scrollClassName={demoCodeHeight}
            tabs={files.map((file) => ({
              name: file.title,
              text: file.code,
              code: <HighlightedCode code={file.code} lang={file.lang} />,
            }))}
          />
        )
      }
    />
  );
}

function Section({ section }: { section: GuideSection }) {
  return (
    <section aria-labelledby={section.id} className="mt-16">
      <h2 id={section.id} className="font-display text-2xl sm:text-[1.75rem]">
        {section.title}
      </h2>
      <div className="mt-5 flex flex-col gap-5">
        {section.blocks.map((block, index) => (
          <Block key={index} block={block} />
        ))}
      </div>
    </section>
  );
}

/** The page's sections, each with the API parts it documents. */
function tocOf(sections: readonly GuideSection[]): TocEntry[] {
  return sections.map((section) => ({
    id: section.id,
    title: section.title,
    children: section.blocks.flatMap((block) =>
      block.kind === "api" ? [{ id: apiAnchor(block.part.name), title: block.part.name }] : [],
    ),
  }));
}

/** A guide: title, description, an optional live demo, then its sections. */
export function GuidePage({ guide, demo }: { guide: Guide; demo?: ReactNode }) {
  const source = demo ? demoSource(guide) : undefined;

  const sections = source
    ? guide.sections.filter((section) => section.id !== "source")
    : guide.sections;

  return (
    <DocsArticle path={guidePath(guide)} title={guide.title} toc={tocOf(sections)}>
      <p className="mt-5 text-lg leading-8 text-pretty text-foreground/80">{guide.description}</p>
      <PageActions markdown={guideMarkdownPath(guide)} />
      <FrameworkNav path={guidePath(guide)} />
      {demo ? (
        <section aria-labelledby="demo" className="mt-10">
          <h2 id="demo" className="sr-only">
            Demo
          </h2>
          <Demo blocks={source?.files ?? []} demo={demo} />
          {source && source.notes.length > 0 ? (
            <div className="mt-5 flex flex-col gap-5">
              {source.notes.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
      {sections.map((section) => (
        <Section key={section.id} section={section} />
      ))}
    </DocsArticle>
  );
}
