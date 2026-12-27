import type { Metadata } from "next";
import type { ReactNode } from "react";

import { MinimalLightbox } from "../../../examples/minimal-lightbox";
import { photos } from "../../../examples/photos";
import { quickStart } from "../../../lib/getting-started";
import { exampleSource, guideMarkdownPath, guidePath, walkLines } from "../../../lib/guides";
import type { GuideBlock, GuideSection } from "../../../lib/guides";
import { highlight } from "../../../lib/highlight";
import type { CodeLine } from "../../../lib/highlight";
import { itemContents, registryItem } from "../../../lib/install";
import {
  CodeBlock,
  CodeLines,
  CodePre,
  LineTokens,
  panelClassName,
  panelHeaderClassName,
} from "../code";
import { CopyButton } from "../copy-button";
import { DocsArticle } from "../docs-article";
import { FrameworkNav } from "../framework-nav";
import { Block } from "../guide-page";
import { Inline } from "../inline";
import { ItemInstall } from "../item-install";
import { PageActions } from "../page-actions";
import { PromptPanel } from "../prompt-panel";
import { Walkthrough } from "./walkthrough";
import type { StageFile, WalkthroughStep } from "./walkthrough";

export const metadata: Metadata = {
  title: `${quickStart.title} — Ombra`,
  description: quickStart.description,
};

const LIGHTBOX = "minimal-lightbox.tsx";

/** The names above the stage, one per step: short, so they fit in a row. */
const labels = new Map([
  ["install", "Install"],
  ["photos", "Photos"],
  ["lightbox-root", "State"],
  ["lightbox-triggers", "Triggers"],
  ["lightbox-viewer", "Viewer"],
  ["lightbox-slides", "Slides"],
  ["render", "Render"],
]);

function labelOf(id: string): string {
  const label = labels.get(id);

  if (!label) throw new Error(`The quick start step ${id} has no label.`);

  return label;
}

function sectionById(id: string): GuideSection {
  const section = quickStart.sections.find((entry) => entry.id === id);

  if (!section) throw new Error(`The quick start has no section ${id}.`);

  return section;
}

const headingClassName = "font-display text-2xl sm:text-3xl";

/** Text the reader sees at any width, and the code only narrow screens show under it. */
function StepBody({ blocks }: { blocks: readonly GuideBlock[] }) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      {blocks.map((block, index) =>
        block.kind === "text" || block.kind === "list" ? (
          <Block key={index} block={block} />
        ) : (
          <div key={index} className="xl:hidden">
            <Block block={block} />
          </div>
        ),
      )}
    </div>
  );
}

/** Drops the first `count` characters of a line, which are its indentation. */
function dedent(line: CodeLine, count: number): CodeLine {
  let left = count;

  return line.flatMap((token) => {
    const cut = Math.min(left, token.content.length);

    left -= cut;

    return cut < token.content.length ? [{ ...token, content: token.content.slice(cut) }] : [];
  });
}

/** The lines a step is about, on their own, for a screen with no room for the stage. */
async function Excerpt({
  file,
  title,
  first,
  last,
}: {
  file: string;
  title: string;
  first: number;
  last: number;
}) {
  const source = exampleSource(file).split("\n");
  const indent = source[first]?.search(/\S/) ?? 0;
  const lines = (await highlight(exampleSource(file), "tsx")).slice(first, last + 1);

  const text = source
    .slice(first, last + 1)
    .map((line) => line.slice(indent))
    .join("\n");

  return (
    <figure className={panelClassName}>
      <figcaption className={panelHeaderClassName}>
        <span className="truncate pl-1 font-mono text-xs text-foreground/70">{title}</span>
        <CopyButton text={text} variant="code" />
      </figcaption>
      <CodePre>
        <CodeLines lines={lines.map((line) => dedent(line, indent))} />
      </CodePre>
    </figure>
  );
}

async function stageFile(file: string, title: string): Promise<StageFile> {
  const text = exampleSource(file);

  return {
    title,
    text,
    lines: (await highlight(text, "tsx")).map((line, index) => (
      <LineTokens key={index} line={line} />
    )),
  };
}

function step(id: string, body: ReactNode, panel: WalkthroughStep["panel"]): WalkthroughStep {
  return { id, label: labelOf(id), body, panel };
}

function sectionStep(id: string, panel: WalkthroughStep["panel"]): WalkthroughStep {
  const section = sectionById(id);

  return step(
    id,
    <>
      <h2 id={id} className={headingClassName}>
        {section.title}
      </h2>
      <StepBody blocks={section.blocks} />
    </>,
    panel,
  );
}

/** The third section, one step per part of the file. The first carries the section's heading. */
function lightboxSteps(): WalkthroughStep[] {
  const section = sectionById("lightbox");
  const walk = section.blocks.find((block) => block.kind === "walk");
  const intro = section.blocks.filter((block) => block.kind === "text");

  if (!walk) throw new Error("The quick start's lightbox section has no walkthrough.");

  return walk.steps.map((entry, index) => {
    const mark = walkLines(walk.file, entry);
    const last = index === walk.steps.length - 1;

    return step(
      entry.id,
      <>
        {index === 0 ? (
          <div className="mb-8">
            <h2 id={section.id} className={headingClassName}>
              {section.title}
            </h2>
            <StepBody blocks={intro} />
          </div>
        ) : null}
        <h3 id={entry.id} className="font-display text-xl sm:text-2xl">
          {entry.title}
        </h3>
        <p className="mt-3 leading-7 text-foreground/80">
          <Inline text={entry.text} />
        </p>
        <div className="mt-4 flex flex-col gap-4 xl:hidden">
          <Excerpt file={walk.file} title={walk.title} {...mark} />
          {last ? (
            <>
              <p className="leading-7 text-foreground/80">The whole file, with its imports:</p>
              <CodeBlock code={exampleSource(walk.file)} lang="tsx" title={walk.title} />
            </>
          ) : null}
        </div>
      </>,
      { file: walk.file, mark },
    );
  });
}

/** The two prompts side by side, each under the text that introduces it. */
function AgentSection() {
  const section = sectionById("with-your-agent");
  const prompts = section.blocks.flatMap((block) => (block.kind === "prompt" ? [block] : []));
  const texts = section.blocks.flatMap((block) => (block.kind === "text" ? [block] : []));

  return (
    <section aria-labelledby={section.id} className="mt-16">
      <h2 id={section.id} className={headingClassName}>
        {section.title}
      </h2>
      <div className="mt-4 grid gap-x-4 gap-y-8 xl:grid-cols-2">
        {prompts.map((block, index) => {
          const text = texts[index];

          return (
            <div key={block.prompt.title} className="flex min-w-0 flex-col justify-between gap-5">
              {text ? <Block block={text} /> : null}
              <PromptPanel
                prompt={block.prompt}
                className={panelClassName}
                headerClassName={panelHeaderClassName}
                height="h-60"
              />
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex max-w-2xl flex-col gap-3">
        {texts.slice(prompts.length).map((block) => (
          <Block key={block.text} block={block} />
        ))}
      </div>
    </section>
  );
}

export default async function QuickStartPage() {
  const files = {
    "photos.ts": await stageFile("photos.ts", "app/photos.ts"),
    [LIGHTBOX]: await stageFile(LIGHTBOX, "app/minimal-lightbox.tsx"),
    "quick-start-page.tsx": await stageFile("quick-start-page.tsx", "app/page.tsx"),
  };

  const ombra = registryItem("ombra");
  const next = sectionById("next");

  const steps = [
    sectionStep("install", { content: <ItemInstall item="ombra" /> }),
    sectionStep("photos", { file: "photos.ts" }),
    ...lightboxSteps(),
    sectionStep("render", { file: "quick-start-page.tsx" }),
  ];

  return (
    <DocsArticle path={guidePath(quickStart)} title={quickStart.title}>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-pretty text-foreground/80">
        {quickStart.description}
      </p>
      <PageActions markdown={guideMarkdownPath(quickStart)} />
      <FrameworkNav path={guidePath(quickStart)} />
      <div role="group" aria-label="Demo" className="mt-10">
        <MinimalLightbox />
      </div>
      <AgentSection />
      <div className="mt-24">
        <Walkthrough
          steps={steps}
          files={files}
          photos={photos.map((photo, index) => ({
            id: photo.id,
            src: `/photos/covers/0${index + 1}.webp`,
          }))}
          installed={ombra ? itemContents(ombra).files.slice(0, 7) : []}
          live={<MinimalLightbox />}
        />
      </div>
      <section aria-labelledby={next.id} className="mt-16">
        <h2 id={next.id} className={headingClassName}>
          {next.title}
        </h2>
        <div className="mt-4 max-w-2xl">
          {next.blocks.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </div>
      </section>
    </DocsArticle>
  );
}
