import { installCommands, layerInstallCommands } from "../../lib/install";
import type { Layer } from "../../lib/install";
import { HighlightedCode, panelClassName, panelHeaderClassName } from "./code";
import { CodeTabs } from "./code-tabs";

/** A registry item's install command, one tab per package manager. */
export function ItemInstall({ item, layer }: { item: string; layer?: Layer | undefined }) {
  const commands = layer ? layerInstallCommands(layer, item) : installCommands(item);

  return (
    <CodeTabs
      label="Package manager"
      className={panelClassName}
      headerClassName={panelHeaderClassName}
      tabs={commands.map((entry) => ({
        name: entry.manager,
        text: entry.command,
        code: <HighlightedCode code={entry.command} lang="bash" />,
      }))}
    />
  );
}
