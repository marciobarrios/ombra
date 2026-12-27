import { Fragment } from "react";
import type { CSSProperties, ReactNode } from "react";

import { highlight, highlightFragment } from "../../lib/highlight";
import type { CodeLanguage, CodeLine } from "../../lib/highlight";
import { codeClassName } from "./classes";
import { CopyButton } from "./copy-button";

type TokenStyle = CSSProperties & { "--shiki-light": string; "--shiki-dark": string };

/** The surface every code panel shares: the prompt, the install tabs and the usage file. */
export const panelClassName =
  "overflow-hidden rounded-xl border border-foreground/10 bg-card shadow-xs dark:shadow-none";

/** Underlined text links on the docs pages. */
export const linkClassName =
  "rounded-sm underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const panelHeaderClassName =
  "flex min-h-11 items-center justify-between gap-3 border-b border-foreground/10 bg-foreground/[0.025] px-3";

/** Coloured spans for one line. The colours come from `.code-tokens` in globals.css. */
export function LineTokens({ line }: { line: CodeLine }) {
  return line.map((token, index) => {
    const style: TokenStyle = { "--shiki-light": token.light, "--shiki-dark": token.dark };

    return (
      <span key={index} style={style}>
        {token.content}
      </span>
    );
  });
}

/**
 * Lines joined by newlines, so the element's text is the source exactly: the prompt test
 * compares `textContent` with what the copy button writes.
 */
export function CodeLines({ lines }: { lines: readonly CodeLine[] }) {
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 ? "\n" : null}
      <LineTokens line={line} />
    </Fragment>
  ));
}

export async function HighlightedCode({ code, lang }: { code: string; lang: CodeLanguage }) {
  return <CodeLines lines={await highlight(code, lang)} />;
}

/** A TypeScript type or value set inline, coloured like the code blocks. */
export async function InlineCode({ code, position }: { code: string; position: "type" | "value" }) {
  return (
    <code className="code-tokens font-mono text-[13px] leading-5 break-words">
      <LineTokens line={await highlightFragment(code, position)} />
    </code>
  );
}

export function CodePre({
  children,
  wrap,
  className = "",
}: {
  children: ReactNode;
  wrap?: boolean;
  /** Extra classes, such as a maximum height. */
  className?: string;
}) {
  return (
    <pre
      tabIndex={0}
      className={`${codeClassName} ${wrap ? "break-words whitespace-pre-wrap" : "overflow-x-auto"} ${className}`}
    >
      <code>{children}</code>
    </pre>
  );
}

/** A file: name in the header, copy button, highlighted source. */
export async function CodeBlock({
  code,
  lang,
  title,
  className = panelClassName,
  scrollClassName,
}: {
  code: string;
  lang: CodeLanguage;
  title: string;
  /** The surface; empty inside a panel that already has one. */
  className?: string;
  /** Extra classes for the code, such as a maximum height. */
  scrollClassName?: string;
}) {
  return (
    <figure className={className}>
      <figcaption className={panelHeaderClassName}>
        <span className="truncate pl-1 font-mono text-xs text-foreground/70">{title}</span>
        <CopyButton text={code} variant="code" />
      </figcaption>
      <CodePre className={scrollClassName}>
        <HighlightedCode code={code} lang={lang} />
      </CodePre>
    </figure>
  );
}
