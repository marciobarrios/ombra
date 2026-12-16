import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Every library file starts with one line that names the Ombra release and the item it came from
// (MAR-89). Copied source has no package version, so this line is how a reader, and the diff of
// `shadcn add --diff`, can tell which release a file is. `pnpm registry:stamp` rewrites it from
// the root `package.json` version; the unit project fails while any file is out of date.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const HEADER_PREFIX = "// From Ombra ";

type RegistryItem = { name: string; type: string; files: { path: string }[] };

export function ombraVersion(): string {
  // SAFETY: the root package.json always has a version; `pnpm install` rejects one without.
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
    version: string;
  };

  return pkg.version;
}

export function versionHeader(item: string, version: string): string {
  return `${HEADER_PREFIX}${version}, item @ombra/${item}. Upgrade guide: https://www.useombra.dev/docs/upgrading`;
}

/**
 * The files that carry a header, by item. The docs examples are starting points to edit, not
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

/** The source with its header set to `header`, replacing an older one. */
export function withHeader(source: string, header: string): string {
  const body = source.startsWith(HEADER_PREFIX) ? source.slice(source.indexOf("\n") + 1) : source;

  return `${header}\n${body}`;
}

function stamp(): void {
  const version = ombraVersion();
  let changed = 0;

  for (const { item, file } of stampedFiles()) {
    const absolute = path.join(root, file);
    const source = readFileSync(absolute, "utf8");
    const next = withHeader(source, versionHeader(item, version));

    if (next !== source) {
      writeFileSync(absolute, next);
      changed += 1;
    }
  }

  console.log(`Stamped ${changed} registry files with Ombra ${version}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) stamp();
