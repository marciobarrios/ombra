import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import type { ReactNode } from "react";

import { itemDocByName, listItemDocs, promptBlocks, promptFor } from "../../../lib/agent-docs";
import type { ItemDoc } from "../../../lib/agent-docs";
import type { SurfaceNote } from "../../../lib/item-surface";
import { ApiTable } from "../api-table";
import {
  CodeBlock,
  HighlightedCode,
  linkClassName,
  panelClassName,
  panelHeaderClassName,
} from "../code";
import { CopyButton } from "../copy-button";
import { DocsArticle } from "../docs-article";
import type { TocEntry } from "../on-this-page";
import { PageActions } from "../page-actions";
import { GalleryDemo, hasGalleryDemo } from "../gallery-demo";
import { ItemInstall } from "../item-install";

type ItemPageProps = PageProps<"/docs/[item]">;

export function generateStaticParams() {
  return listItemDocs().map((doc) => ({ item: doc.name }));
}

export async function generateMetadata({ params }: ItemPageProps): Promise<Metadata> {
  const { item } = await params;
  const doc = itemDocByName(item);

  if (!doc) return {};

  return { title: `${doc.title} — Ombra`, description: doc.description };
}

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className="font-display text-2xl sm:text-[1.75rem]">
        {title}
      </h2>
      {intro ? <p className="mt-2 text-sm leading-6 text-foreground/70">{intro}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * The prompt an agent follows. The `pre` holds the prompt text exactly, with the install
 * command and the usage example highlighted in place, so what it shows is what Copy writes.
 */
function PromptPanel({ doc }: { doc: ItemDoc }) {
  return (
    <section aria-labelledby="prompt" className={`mt-10 ${panelClassName}`}>
      <div className={`${panelHeaderClassName} flex-wrap py-2`}>
        <div className="flex min-w-0 items-center gap-2 pl-1">
          <Sparkles aria-hidden="true" className="size-4 shrink-0 text-brand" />
          <h2 id="prompt" className="text-sm font-medium">
            Prompt
          </h2>
          <span className="text-xs text-foreground/70">for your coding agent</span>
        </div>
        <div className="flex items-center gap-4">
          <a href={doc.markdownPath} className={`text-xs text-foreground/70 ${linkClassName}`}>
            Markdown
          </a>
          <CopyButton text={promptFor(doc)} variant="prompt" />
        </div>
      </div>
      <div className="relative">
        <pre
          data-agent-prompt=""
          tabIndex={0}
          aria-label="Prompt text"
          className="code-tokens max-h-[26rem] overflow-y-auto px-4 pt-4 pb-10 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-foreground/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:text-[13px] sm:leading-6"
        >
          {promptBlocks(doc).map((block, index) => (
            <Fragment key={block.text}>
              {index > 0 ? "\n" : null}
              {block.lang ? <HighlightedCode code={block.text} lang={block.lang} /> : block.text}
            </Fragment>
          ))}
        </pre>
        {/* Says the prompt goes on below the fold. The bottom padding lets the last line clear it. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-card to-transparent"
        />
      </div>
    </section>
  );
}

const nameColumn = { Props: "Prop", Parameters: "Parameter", "Item fields": "Field" } as const;

function apiListId(title: keyof typeof nameColumn): string {
  return title.toLowerCase().replace(" ", "-");
}

/** The page's sections in order, for its table of contents. */
function tocFor(doc: ItemDoc): TocEntry[] {
  const lists = ([doc.propsTitle, "Item fields"] as const).flatMap((title) =>
    (title === "Item fields" ? doc.fields : doc.props).length > 0
      ? [{ id: apiListId(title), title }]
      : [],
  );

  return [
    { id: "prompt", title: "Prompt" },
    { id: "installation", title: "Installation" },
    { id: "usage", title: "Usage" },
    ...lists,
    ...(hasGalleryDemo(doc.name) ? [{ id: "gallery", title: "Gallery" }] : []),
  ];
}

function ApiList({
  title,
  entries,
}: {
  title: keyof typeof nameColumn;
  entries: readonly SurfaceNote[];
}) {
  if (entries.length === 0) return null;

  return (
    <Section id={apiListId(title)} title={title}>
      <ApiTable nameLabel={nameColumn[title]} entries={entries} />
    </Section>
  );
}

export default async function ItemDocsPage({ params }: ItemPageProps) {
  const { item } = await params;
  const doc = itemDocByName(item);

  if (!doc) notFound();

  return (
    <DocsArticle path={`/docs/${doc.name}`} title={doc.title} toc={tocFor(doc)}>
      <p className="mt-5 text-lg leading-8 text-pretty text-foreground/80">{doc.description}</p>
      <PageActions markdown={doc.markdownPath} />
      <PromptPanel doc={doc} />
      <Section
        id="installation"
        title="Installation"
        intro={
          // The one item here that is the core's own source, so nothing of it comes from npm.
          doc.name === "ombra-morph" ? (
            "The shadcn CLI copies the source into your project. There is no package to update."
          ) : (
            <>
              The shadcn CLI copies the React files into your project and installs{" "}
              <code>@useombra/core</code>, the behaviour under them, from npm. See{" "}
              <Link className={linkClassName} href="/docs/upgrading#core">
                how it updates
              </Link>
              .
            </>
          )
        }
      >
        <ItemInstall item={doc.name} />
      </Section>
      <Section
        id="usage"
        title="Usage"
        intro="The docs app typechecks this file against the registry source."
      >
        <CodeBlock code={doc.example} lang="tsx" title={doc.usageFile} />
      </Section>
      <ApiList title={doc.propsTitle} entries={doc.props} />
      <ApiList title="Item fields" entries={doc.fields} />
      {hasGalleryDemo(doc.name) ? <GalleryDemo item={doc.name} /> : null}
    </DocsArticle>
  );
}
