import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkOutCore, COPIED_CORE_ITEMS } from "./core-source.ts";
import type { CoreSource } from "./core-source.ts";
import { buildLayerRegistry } from "./layers.ts";
import { coreVersionLine, withVersionLine } from "./version-line.ts";

// Builds the registry's JSON. The items import the behaviour core from npm, so `shadcn build`
// does most of it; what it cannot do is take the copied core files from a release of the core
// rather than from this checkout. The Solid, Svelte and Vue items go in a
// folder each beside them: `solid`, `svelte` and `vue`.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

type RegistryFile = { path: string; content?: string };

type RegistryItem = { name: string; files: RegistryFile[] };

function readJson<T>(file: string): T {
  // SAFETY: callers read registry.json, or what `shadcn build` made from it, both validated
  // against shadcn's schema, which holds every field of the types above.
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

/** Runs `shadcn build` into `out`, with the copied core files from `core`. */
export function buildRegistry(out: string, core: CoreSource): void {
  const directory = path.resolve(root, out);

  execFileSync(
    path.join(root, "node_modules/.bin/shadcn"),
    ["build", "registry.json", "-o", directory],
    { cwd: root, stdio: "pipe" },
  );

  const checkout = checkOutCore(core);

  try {
    // The list of files comes with the source: a release may lack a module added since.
    const { items } = readJson<{ items: RegistryItem[] }>(path.join(checkout.dir, "registry.json"));
    const indexFile = path.join(directory, "registry.json");
    const index = readJson<{ items: RegistryItem[] }>(indexFile);

    for (const name of COPIED_CORE_ITEMS) {
      const files = items.find((item) => item.name === name)?.files;
      const listed = index.items.find((item) => item.name === name);

      if (!files || !listed) throw new Error(`registry.json has no ${name} item.`);

      const file = path.join(directory, `${name}.json`);
      const line = coreVersionLine(name, checkout.version);

      const built = files.map((entry) => ({
        ...entry,
        content: withVersionLine(readFileSync(path.join(checkout.dir, entry.path), "utf8"), line),
      }));

      writeFileSync(
        file,
        JSON.stringify({ ...readJson<RegistryItem>(file), files: built }, null, 2),
      );
      listed.files = files;
    }

    writeFileSync(indexFile, JSON.stringify(index, null, 2));
  } finally {
    checkout.dispose();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];

  if (!out) throw new Error("Usage: node tools/registry/build.ts <output folder>");

  buildRegistry(out, "released");
  buildLayerRegistry("solid", path.join(out, "solid"));
  buildLayerRegistry("svelte", path.join(out, "svelte"));
  buildLayerRegistry("vue", path.join(out, "vue"));
  console.log(`Built the registry into ${out}.`);
}
