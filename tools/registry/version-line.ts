import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Every library file ends with one line that names the Ombra release and the item it came from
// (MAR-89). Copied source has no package version, so this line is how a reader, and the diff of
// `shadcn add --diff`, can tell which release a file is. It is the last line, not the first,
// because `shadcn add` drops every comment above a file's first statement. `pnpm registry:stamp`
// rewrites it from the root `package.json` version; the unit project fails while any file is out
// of date.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const PREFIX = "// From Ombra ";

type RegistryItem = { name: string; type: string; files: { path: string }[] };

export function ombraVersion(): string {
  // SAFETY: the root package.json always has a version; `pnpm install` rejects one without.
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
    version: string;
  };

  return pkg.version;
}

export function versionLine(item: string, version: string): string {
  return `${PREFIX}${version}, item @ombra/${item}. Upgrade guide: https://www.useombra.dev/docs/upgrading`;
}

/**
 * The line of a copied core file in the built registry. Those files come from a release of the
 * core, which has a version of its own.
 */
export function coreVersionLine(item: string, version: string): string {
  return `// From @useombra/core ${version}, item @ombra/${item}. Upgrade guide: https://www.useombra.dev/docs/upgrading`;
}

/** The framework layers with a registry of their own, each in `registry/<layer>/registry.json`. */
export type Layer = "solid" | "svelte" | "vue";

/** The line of a file in a layer's built registry, as a comment in that file's language. */
export function layerVersionLine(
  layer: Layer,
  item: string,
  version: string,
  file: string,
): string {
  const text = `From Ombra ${version}, item ${layer}/${item}. Upgrade guide: https://www.useombra.dev/docs/${layer}#upgrading`;

  return file.endsWith(`.${layer}`) ? `<!-- ${text} -->` : `// ${text}`;
}

/** Whether a line is a version line, of any release. */
export function isVersionLine(line: string): boolean {
  return line.startsWith(PREFIX);
}

/**
 * The files that carry the line, by item. The docs examples are starting points to edit, not
 * files to upgrade, so they carry none.
 */
export function stampedFiles(): { item: string; file: string }[] {
  // SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI.
  const registry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8")) as {
    items: RegistryItem[];
  };

  return registry.items
    .filter((item) => item.type !== "registry:example")
    .flatMap((item) => item.files.map((file) => ({ item: item.name, file: file.path })));
}

/** The source with its last line set to `line`, replacing an older version line. */
export function withVersionLine(source: string, line: string): string {
  const lines = source.trimEnd().split("\n");

  if (isVersionLine(lines.at(-1) ?? "")) lines.pop();

  return `${lines.join("\n").trimEnd()}\n\n${line}\n`;
}

/** The last line of a file. */
export function lastLine(source: string): string | undefined {
  return source.trimEnd().split("\n").at(-1);
}

function stamp(): void {
  const version = ombraVersion();
  let changed = 0;

  for (const { item, file } of stampedFiles()) {
    const absolute = path.join(root, file);
    const source = readFileSync(absolute, "utf8");
    const next = withVersionLine(source, versionLine(item, version));

    if (next !== source) {
      writeFileSync(absolute, next);
      changed += 1;
    }
  }

  console.log(`Stamped ${changed} registry files with Ombra ${version}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) stamp();
