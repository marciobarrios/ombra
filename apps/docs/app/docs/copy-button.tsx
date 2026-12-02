"use client";

import { Check, Copy } from "lucide-react";
import { useReducer } from "react";

type CopyState = { status: "idle" | "copied" | "failed" };

type CopyAction = { type: "copy-succeeded" } | { type: "copy-failed" } | { type: "copy-reset" };

function copyReducer(_state: CopyState, action: CopyAction): CopyState {
  switch (action.type) {
    case "copy-succeeded":
      return { status: "copied" };
    case "copy-failed":
      return { status: "failed" };
    case "copy-reset":
      return { status: "idle" };
  }
}

const variants = {
  prompt: {
    idle: "Copy prompt",
    className:
      "min-h-9 gap-2 rounded-full bg-foreground px-4 text-sm text-background hover:bg-foreground/85",
    announcement: "Prompt copied.",
  },
  code: {
    idle: "Copy",
    className:
      "min-h-7 gap-1.5 rounded-md px-2 text-xs text-foreground/70 hover:bg-foreground/[0.06] hover:text-foreground",
    announcement: "Code copied.",
  },
  page: {
    idle: "Copy page",
    className:
      "min-h-7 gap-1.5 rounded-md border border-foreground/15 px-2.5 text-xs text-foreground/80 hover:bg-foreground/[0.06] hover:text-foreground",
    announcement: "Page copied as Markdown.",
  },
} as const;

/** What to copy: text the page already holds, or a Markdown file fetched on press. */
type CopySource = { text: string } | { href: string };

async function markdownAt(href: string): Promise<Blob> {
  const response = await fetch(href);

  if (!response.ok) throw new Error(`${href} answered ${response.status}`);

  return new Blob([await response.text()], { type: "text/plain" });
}

/**
 * Writes the source to the clipboard. A fetched file goes in as a pending `ClipboardItem`, so
 * Safari still counts the write as part of the press while the file downloads.
 */
function copySource(source: CopySource): Promise<void> {
  if ("text" in source) return navigator.clipboard.writeText(source.text);

  if (!("ClipboardItem" in window)) {
    return markdownAt(source.href)
      .then((blob) => blob.text())
      .then((text) => navigator.clipboard.writeText(text));
  }

  return navigator.clipboard.write([new ClipboardItem({ "text/plain": markdownAt(source.href) })]);
}

/**
 * Copies `text`, or the Markdown at `href`, to the clipboard. The code variant reads "Copy" on
 * screen and "Copy code" to assistive technology, so several blocks on one page keep distinct
 * names from the prompt and page buttons.
 */
export function CopyButton({
  variant,
  ...source
}: CopySource & { variant: "prompt" | "code" | "page" }) {
  const [state, dispatch] = useReducer(copyReducer, { status: "idle" });
  const copy = variants[variant];
  const Icon = state.status === "copied" ? Check : Copy;

  return (
    <>
      <button
        type="button"
        className={`inline-flex shrink-0 items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${copy.className}`}
        onClick={() => {
          void copySource(source).then(
            () => {
              dispatch({ type: "copy-succeeded" });
              window.setTimeout(() => dispatch({ type: "copy-reset" }), 2000);
            },
            () => dispatch({ type: "copy-failed" }),
          );
        }}
      >
        <Icon aria-hidden="true" className="size-3.5" />
        {state.status === "copied" ? (
          "Copied"
        ) : state.status === "failed" ? (
          "Copy failed"
        ) : variant === "code" ? (
          <>
            {copy.idle}
            <span className="sr-only"> code</span>
          </>
        ) : (
          copy.idle
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {state.status === "copied" ? copy.announcement : ""}
      </span>
    </>
  );
}
