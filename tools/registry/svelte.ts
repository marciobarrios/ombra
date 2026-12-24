import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ombraVersion, svelteVersionLine, withVersionLine } from "./version-line.ts";

// Builds the Svelte registry, `registry/svelte/registry.json`, with shadcn-svelte's own CLI, from a
// copy of the files. The copy differs from the source in three ways:
//
// - the global CSS comes from the React `ombra` item, so the two layers cannot drift apart;
// - `gallery-layout.ts`, which lives with the React files, is imported from the same folder;
// - each file ends with its version line. The React files carry theirs in the source, because
//   `shadcn build` reads them there.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Where the React layer's `gallery-layout.ts` is, as the Svelte sources import it. */
const REACT_LAYER = "../../ombra/";

export type SvelteRegistryItem = {
  name: string;
  type: string;
  title: string;
  description: string;
  dependencies: string[];
  registryDependencies: string[];
  files: { path: string; type: string; target: string }[];
};

type SvelteRegistry = { items: SvelteRegistryItem[] };

function readJson<T>(file: string): T {
  // SAFETY: callers read our own registry.json files. shadcn's schema covers the React one
  // (`pnpm registry:validate`), and shadcn-svelte's CLI parses the Svelte one with its own.
  return JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;
}

export function svelteRegistry(): SvelteRegistry {
  return readJson("registry/svelte/registry.json");
}

/** Runs `shadcn-svelte registry build` into `out`. */
export function buildSvelteRegistry(out: string): void {
  const directory = path.resolve(root, out);
  const staging = mkdtempSync(path.join(tmpdir(), "ombra-svelte-registry-"));

  const stage = (file: string, content: string) => {
    mkdirSync(path.dirname(path.join(staging, file)), { recursive: true });
    writeFileSync(path.join(staging, file), content);
  };

  const registry = svelteRegistry();

  const react = readJson<{ items: { name: string; css?: object; cssVars?: object }[] }>(
    "registry.json",
  ).items.find((item) => item.name === "ombra");

  if (!react?.css || !react.cssVars) throw new Error("The React ombra item has no global CSS.");

  const { css, cssVars } = react;
  const version = ombraVersion();

  try {
    for (const item of registry.items) {
      for (const file of item.files) {
        const source = readFileSync(path.join(root, file.path), "utf8");

        stage(
          file.path,
          withVersionLine(
            source.replaceAll(REACT_LAYER, "./"),
            svelteVersionLine(item.name, version, file.path),
          ),
        );
      }
    }

    stage(
      "registry.json",
      JSON.stringify({
        ...registry,
        items: registry.items.map((item) =>
          item.name === "ombra" ? { ...item, css, cssVars } : item,
        ),
      }),
    );
    // The CLI reads the project's dependencies to guess an item's. Ours are all declared.
    stage("package.json", "{}");

    execFileSync(
      path.join(root, "node_modules/.bin/shadcn-svelte"),
      ["registry", "build", "registry.json", "--output", directory],
      { cwd: staging, stdio: "pipe" },
    );
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
