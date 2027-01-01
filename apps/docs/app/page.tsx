import { Fragment } from "react";
import Link from "next/link";

import { setupPrompt } from "../lib/agent-prompts";
import { frameworks } from "../lib/frameworks";
import {
  linkClassName as docsLinkClassName,
  panelClassName,
  panelHeaderClassName,
} from "./docs/code";
import { PromptPanel } from "./docs/prompt-panel";
import { PhotoCredit } from "./photo-credit";
import { PhotoWall } from "./photo-wall";
import { ThemeControl } from "./theme-control";

const wall = [
  "glacial-lake",
  "granite-pines",
  "nebula",
  "forest-bridge",
  "sunlit-leaves",
  "cloud-peaks",
  "ocean-swell",
];

const linkClassName =
  "inline-flex min-h-11 items-center text-sm underline decoration-foreground/30 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** The home page names the HTML guide after the stacks it covers, not the picker label. */
function frameworkLabel(name: string): string {
  return name === "HTML" ? "Web Components (HTML and Astro)" : name;
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col px-5 pt-6 pb-20 sm:px-8">
      <div className="flex items-center justify-between">
        <p className="text-xl font-medium tracking-[-0.04em]">Ombra</p>
        <ThemeControl />
      </div>
      <div className="mt-14 grid gap-x-12 gap-y-7 lg:mt-20 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <h1 className="font-display max-w-[11ch] text-6xl leading-[0.95] tracking-[-0.055em] sm:text-7xl xl:text-8xl">
          A lightbox you own.
        </h1>
        <div>
          <p className="max-w-xl text-lg leading-8 text-pretty text-foreground/80">
            Ombra is a small, modern lightbox built for performance and expressive motion. It works
            with{" "}
            {frameworks.map((framework, index) => {
              const last = index === frameworks.length - 1;

              return (
                <Fragment key={framework.path}>
                  {index === 0 ? null : last ? ", and " : ", "}
                  <Link href={framework.path} className={docsLinkClassName}>
                    {frameworkLabel(framework.name)}
                  </Link>
                </Fragment>
              );
            })}
            . Native browser animations, fluid gestures, and zero animation-library dependencies.
            Copy the source or add the custom elements, make it yours, and give your images room to
            shine.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/docs"
              className="inline-flex min-h-12 items-center rounded-full bg-foreground px-6 font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Read the docs
            </Link>
            <Link href="/docs/quick-start" className={linkClassName}>
              Quick start
            </Link>
            <Link href="/spike" className={linkClassName}>
              Open the morph spike
            </Link>
            <Link href="/performance" className={linkClassName}>
              Performance budget
            </Link>
          </div>
        </div>
      </div>
      <section aria-labelledby="demo" className="mt-14">
        <h2 id="demo" className="font-display text-3xl sm:text-4xl">
          Try it
        </h2>
        <p className="mt-2 text-sm leading-6 text-foreground/70">
          Press a photo. Swipe or use the arrow keys, pinch or double-tap to zoom, and pull up or
          down to close.
        </p>
        <div className="mt-6">
          <PhotoWall ids={wall} />
        </div>
        <PhotoCredit />
      </section>
      <section aria-labelledby="with-your-agent" className="mt-28 max-w-4xl">
        <h2 id="with-your-agent" className="font-display text-3xl sm:text-4xl">
          Set it up with your agent
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-foreground/70">
          Copy this prompt into your coding agent. It checks your project, installs Ombra and tells
          you what it changed. The{" "}
          <Link href="/docs/installation" className={docsLinkClassName}>
            installation guide
          </Link>{" "}
          has the same steps by hand.
        </p>
        <div className="mt-6">
          <PromptPanel
            prompt={setupPrompt}
            className={panelClassName}
            headerClassName={panelHeaderClassName}
          />
        </div>
      </section>
    </main>
  );
}
