import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The React layer imports the behaviour core as `@useombra/core/<module>`. The package is not on
// npm yet, so the registry ships the core's files next to the parts that use them (the
// `ombra-core` and `ombra-morph` items), and the built items import them relatively. Once the
// core is published, the items depend on it and this rewrite goes.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const CORE_IMPORT = /(["'])@useombra\/core\/([\w-]+)\1/g;

/** The source as `shadcn add` writes it, with the core's modules in the same folder. */
export function inlineCoreImports(source: string): string {
  return source.replace(CORE_IMPORT, "$1./$2$1");
}

type BuiltItem = { files?: { content?: string }[] };

/** Runs `shadcn build` into `out`, then points the core's imports at the copied files. */
export function buildRegistry(out: string): void {
  const directory = path.resolve(root, out);

  execFileSync(
    path.join(root, "node_modules/.bin/shadcn"),
    ["build", "registry.json", "-o", directory],
    { cwd: root, stdio: "pipe" },
  );

  for (const name of readdirSync(directory)) {
    if (!name.endsWith(".json")) continue;

    const file = path.join(directory, name);
    // SAFETY: `shadcn build` writes one item per file with these fields of the item schema. Its
    // index, `registry.json`, has no `files` of its own.
    const item = JSON.parse(readFileSync(file, "utf8")) as BuiltItem;

    for (const entry of item.files ?? []) {
      if (entry.content !== undefined) entry.content = inlineCoreImports(entry.content);
    }

    writeFileSync(file, JSON.stringify(item, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];

  if (!out) throw new Error("Usage: node tools/registry/build.ts <output folder>");

  buildRegistry(out);
  console.log(`Built the registry into ${out}.`);
}
