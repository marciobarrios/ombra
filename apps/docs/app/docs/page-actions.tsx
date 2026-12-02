import { linkClassName } from "./code";
import { CopyButton } from "./copy-button";

/** The page as Markdown, to read or to copy into a chat with a coding agent. */
export function PageActions({ markdown }: { markdown: string }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
      <CopyButton href={markdown} variant="page" />
      <a href={markdown} className={`text-foreground/70 ${linkClassName}`}>
        Markdown
      </a>
    </div>
  );
}
