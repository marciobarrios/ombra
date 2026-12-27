"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { codeClassName } from "../classes";
import { CopyButton } from "../copy-button";
import { lastAbove, subscribeToReading } from "../reading-position";
import { Scene } from "./scene";
import type { ScenePhoto } from "./scene";

/** A file on the stage. Steps that explain the same file share it, so it stays as you scroll. */
export type StageFile = {
  title: string;
  text: string;
  /** Its lines, already highlighted on the server. */
  lines: readonly ReactNode[];
};

export type WalkthroughStep = {
  /** The id of the step's heading, inside `body`. */
  id: string;
  /** The step's name above the stage. */
  label: string;
  body: ReactNode;
  /** What the stage shows under the preview: a file, or the install command. */
  panel: { file: string; mark?: { first: number; last: number } } | { content: ReactNode };
};

/** A step is current once its heading passes this share of the window's height. */
const READING_SHARE = 0.6;

/** The lines kept in view above the ones a step marks. */
const CONTEXT_PX = 48;

function serverStep(): string | null {
  return null;
}

function FilePanel({
  file,
  mark,
}: {
  file: StageFile;
  mark: { first: number; last: number } | undefined;
}) {
  const code = useRef<HTMLPreElement>(null);
  const first = mark?.first ?? 0;

  useEffect(() => {
    const view = code.current;
    const line = view?.querySelector<HTMLElement>(`[data-line="${first}"]`);

    if (view && line) view.scrollTop = line.offsetTop - CONTEXT_PX;
  }, [first]);

  return (
    <>
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-3 border-b border-foreground/10 px-3">
        <span className="truncate pl-1 font-mono text-xs text-foreground/70">{file.title}</span>
        <CopyButton text={file.text} variant="code" />
      </div>
      <pre
        ref={code}
        tabIndex={0}
        aria-label={file.title}
        className={`${codeClassName} relative min-h-0 flex-1 overflow-auto px-0! motion-safe:scroll-smooth`}
      >
        <code className="block w-max min-w-full">
          {file.lines.map((line, index) => {
            const marked = mark && index >= mark.first && index <= mark.last;

            return (
              <span
                key={index}
                data-line={index}
                className={`block min-h-6 border-l-2 px-4 transition-colors duration-300 ${
                  marked ? "border-brand bg-foreground/[0.05]" : "border-transparent"
                }`}
              >
                {line}
              </span>
            );
          })}
        </code>
      </pre>
    </>
  );
}

/**
 * The quick start's steps. On a wide screen they scroll past a stage that stays: a preview of
 * what you have so far, and the file with the step's lines marked. On a narrow one each step
 * carries its own code, in `body`.
 */
export function Walkthrough({
  steps,
  files,
  photos,
  installed,
  live,
}: {
  steps: readonly WalkthroughStep[];
  files: Readonly<Record<string, StageFile>>;
  photos: readonly ScenePhoto[];
  /** The first files the install copies. */
  installed: readonly string[];
  /** The finished lightbox, for the last step. */
  live: ReactNode;
}) {
  const key = steps.map((step) => step.id).join(" ");

  const snapshot = useCallback(
    () => lastAbove(key.split(" "), window.innerHeight * READING_SHARE),
    [key],
  );

  const current = useSyncExternalStore(subscribeToReading, snapshot, serverStep);

  const active = Math.max(
    0,
    steps.findIndex((step) => step.id === current),
  );

  const panel = steps[active]?.panel;
  const file = panel && "file" in panel ? files[panel.file] : undefined;

  return (
    <div className="mt-8 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:gap-14">
      <div>
        {steps.map((step) => (
          <section
            key={step.id}
            aria-labelledby={step.id}
            className="mt-14 first:mt-0 xl:mt-0 xl:flex xl:min-h-[74vh] xl:flex-col xl:pt-4 xl:last:min-h-[calc(100dvh-6.5rem)]"
          >
            {step.body}
          </section>
        ))}
      </div>
      <div className="sticky top-20 hidden h-[calc(100dvh-6.5rem)] min-h-[30rem] flex-col gap-3 self-start rounded-2xl bg-foreground/[0.05] p-3 xl:flex">
        <nav aria-label="Steps" className="shrink-0 px-1">
          <ol className="flex gap-1.5">
            {steps.map((step, index) => (
              <li key={step.id} className="min-w-0 flex-1">
                <a
                  href={`#${step.id}`}
                  aria-current={index === active ? "step" : undefined}
                  className={`block truncate rounded-sm pt-2 pb-1 text-[0.8125rem] transition-colors before:mb-1.5 before:block before:h-0.5 before:rounded-full before:transition-colors before:duration-300 focus-visible:outline-2 focus-visible:outline-brand ${
                    index <= active ? "before:bg-brand" : "before:bg-foreground/15"
                  } ${index === active ? "font-medium" : "text-foreground/70 hover:text-foreground"}`}
                >
                  {step.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <Scene step={active} photos={photos} installed={installed} live={live} />
        {file && panel && "file" in panel ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-foreground/10 bg-card">
            <FilePanel key={panel.file} file={file} mark={panel.mark} />
          </div>
        ) : panel && "content" in panel ? (
          <div className="shrink-0">{panel.content}</div>
        ) : null}
      </div>
    </div>
  );
}
