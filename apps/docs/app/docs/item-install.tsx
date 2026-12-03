import { installCommands } from "../../lib/install";
import { HighlightedCode, panelClassName, panelHeaderClassName } from "./code";
import { CodeTabs } from "./code-tabs";

/** A registry item's install command, one tab per package manager. */
export function ItemInstall({ item }: { item: string }) {
  return (
    <CodeTabs
      label="Package manager"
      className={panelClassName}
      headerClassName={panelHeaderClassName}
      tabs={installCommands(item).map((entry) => ({
        name: entry.manager,
        text: entry.command,
        code: <HighlightedCode code={entry.command} lang="bash" />,
      }))}
    />
  );
}
