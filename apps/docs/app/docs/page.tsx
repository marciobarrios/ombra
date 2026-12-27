import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { DOCS_INTRO } from "../../lib/agent-docs";
import { examplesInOrder } from "../../lib/example-catalog";
import { frameworks } from "../../lib/frameworks";
import { exampleSource } from "../../lib/guides";
import { docsSections } from "../../lib/navigation";
import type { NavGroup } from "../../lib/navigation";
import { PhotoCredit } from "../photo-credit";
import { PhotoWall } from "../photo-wall";
import { CodeBlock, linkClassName } from "./code";
import { ExampleCards } from "./example-cards";
import { FrameworkPicker } from "./framework-picker";
import { fileLanguage } from "./guide-page";
import { ItemInstall } from "./item-install";

export const metadata: Metadata = {
  title: "Docs — Ombra",
  description: DOCS_INTRO,
};

const wall = ["boats", "road", "night", "forest", "falls", "shore", "dock"];

const headingClassName = "font-display text-3xl leading-[1.05] sm:text-5xl";

/** A group's pages. A group on its own in its section leaves its title to the section's. */
function GroupLinks({ group, alone }: { group: NavGroup; alone: boolean }) {
  return (
    <section aria-labelledby={`index-${group.id}`}>
      <h4 id={`index-${group.id}`} className={alone ? "sr-only" : "text-sm text-foreground/70"}>
        {group.title}
      </h4>
      <ul className="mt-1">
        {group.entries.map((entry) => (
          <li key={entry.path}>
            <Link
              href={entry.path}
              className="block rounded-sm py-1.5 leading-6 decoration-foreground/40 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
            >
              {entry.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DocsIndexPage() {
  return (
    <main aria-labelledby="page-title">
      <div className="grid gap-x-12 gap-y-7 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <h1
          id="page-title"
          className="font-display max-w-[9ch] text-6xl leading-[0.95] tracking-[-0.055em] sm:text-7xl xl:text-8xl"
        >
          Press any photo
        </h1>
        <div>
          <p className="max-w-xl text-lg leading-8 text-pretty text-foreground/80">
            Each one opens in Ombra. Swipe, zoom, pull to close. Then copy the source into your
            project and change what you like.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/docs/quick-start"
              className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-foreground px-6 font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Quick start
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
            <Link
              href="/docs/examples"
              className="inline-flex min-h-12 items-center rounded-full bg-foreground/[0.06] px-6 font-medium transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Browse the examples
            </Link>
          </div>
        </div>
      </div>
      <div className="mt-10 lg:mt-12">
        <PhotoWall ids={wall} />
      </div>

      <section aria-labelledby="framework" className="mt-28 grid gap-x-16 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 id="framework" className={headingClassName}>
            Pick your framework
          </h2>
          <p className="mt-5 max-w-md text-lg leading-8 text-pretty text-foreground/80">
            One command copies the components into your project, written for your framework. On a
            plain HTML page or in Astro, they are custom elements. The behaviour under them is the
            same in every version.
          </p>
        </div>
        <div className="min-w-0">
          <FrameworkPicker
            options={frameworks.map((framework) => ({
              name: framework.name,
              content: (
                <div className="flex flex-col gap-4">
                  {framework.noInstall ? null : (
                    <ItemInstall item="ombra-gallery" layer={framework.layer} />
                  )}
                  <CodeBlock
                    code={exampleSource(framework.file)}
                    lang={fileLanguage(framework.file)}
                    title={framework.title}
                  />
                  <p>
                    <Link href={framework.path} className={linkClassName}>
                      Start with {framework.name}
                    </Link>
                  </p>
                </div>
              ),
            }))}
          />
        </div>
      </section>

      <section aria-labelledby="building" className="mt-28">
        <h2 id="building" className={`${headingClassName} mb-7`}>
          What are you building?
        </h2>
        <ExampleCards limit={9} label="What are you building?" />
        <p className="mt-10">
          <Link href="/docs/examples" className={linkClassName}>
            See all {examplesInOrder.length} examples
          </Link>
        </p>
      </section>

      <section aria-labelledby="every-page" className="mt-28">
        <h2 id="every-page" className={headingClassName}>
          Every page
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {docsSections().map((section) => (
            <div key={section.id} className="border-t border-foreground/15 pt-4">
              <h3 className="text-lg font-medium">{section.title}</h3>
              <div className="mt-3 flex flex-col gap-5">
                {section.groups.map((group) => (
                  <GroupLinks key={group.id} group={group} alone={section.groups.length === 1} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-12 text-sm leading-6 text-foreground/70">
          For coding agents,{" "}
          <a href="/llms.txt" className={linkClassName}>
            llms.txt
          </a>{" "}
          lists these pages, and{" "}
          <a href="/docs.md" className={linkClassName}>
            this page has a Markdown version
          </a>
          .
        </p>
        <PhotoCredit />
      </section>
    </main>
  );
}
