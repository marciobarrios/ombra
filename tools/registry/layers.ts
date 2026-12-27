import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { layerVersionLine, ombraVersion, withVersionLine } from "./version-line.ts";
import type { Layer } from "./version-line.ts";

// Builds the Solid, Svelte and Vue registries, `registry/<layer>/registry.json`, from a copy of the
// files. shadcn's own CLI builds the Solid one, and shadcn-svelte's and shadcn-vue's the others.
// The copy differs from the source in three ways:
//
// - the global CSS comes from the React `ombra` item, so the layers cannot drift apart;
// - `gallery-layout.ts`, which lives with the React files, is imported from the same folder;
// - each file ends with its version line. The React files carry theirs in the source, because
//   `shadcn build` reads them there.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Where the React layer's `gallery-layout.ts` is, as the other layers' sources import it. */
const REACT_LAYER = "../../ombra/";

export type LayerFile = {
  path: string;
  type: string;
  /** Not in Vue. shadcn-vue reads a target from the project's root, not its components folder. */
  target?: string;
};

export type LayerItem = {
  name: string;
  type: string;
  title: string;
  description: string;
  dependencies: string[];
  registryDependencies: string[];
  files: LayerFile[];
};

type LayerRegistry = { items: LayerItem[] };

const builders: Record<
  Layer,
  {
    command: readonly [cli: string, ...args: string[]];
    /** Where a file is in the copy. */
    staged: (file: string) => string;
  }
> = {
  solid: {
    command: ["shadcn", "build", "registry.json", "--output"],
    staged: (file) => file,
  },
  svelte: {
    command: ["shadcn-svelte", "registry", "build", "registry.json", "--output"],
    staged: (file) => file,
  },
  vue: {
    command: ["shadcn-vue", "build", "registry.json", "--output"],
    // Without a target, shadcn-vue copies a file to its path's last folder, inside the project's
    // components folder.
    staged: (file) => `ombra/${path.basename(file)}`,
  },
};

function readJson<T>(file: string): T {
  // SAFETY: callers read our own registry.json files. shadcn's schema covers the React one
  // (`pnpm registry:validate`), and each layer's CLI parses its own.
  return JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;
}

export function layerRegistry(layer: Layer): LayerRegistry {
  return readJson(`registry/${layer}/registry.json`);
}

/** Builds a layer's registry into `out`. */
export function buildLayerRegistry(layer: Layer, out: string): void {
  const directory = path.resolve(root, out);
  const staging = mkdtempSync(path.join(tmpdir(), `ombra-${layer}-registry-`));

  const stage = (file: string, content: string) => {
    mkdirSync(path.dirname(path.join(staging, file)), { recursive: true });
    writeFileSync(path.join(staging, file), content);
  };

  const { command, staged } = builders[layer];
  const [cli, ...args] = command;
  const registry = layerRegistry(layer);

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
          staged(file.path),
          withVersionLine(
            source.replaceAll(REACT_LAYER, "./"),
            layerVersionLine(layer, item.name, version, file.path),
          ),
        );
      }
    }

    stage(
      "registry.json",
      JSON.stringify({
        ...registry,
        items: registry.items.map((item) => {
          const files = item.files.map((file) => ({ ...file, path: staged(file.path) }));

          return item.name === "ombra" ? { ...item, css, cssVars, files } : { ...item, files };
        }),
      }),
    );
    // shadcn-svelte reads the project's dependencies to guess an item's. Ours are all declared.
    stage("package.json", "{}");

    // shadcn-vue writes only into a folder that exists.
    mkdirSync(directory, { recursive: true });

    execFileSync(path.join(root, "node_modules/.bin", cli), [...args, directory], {
      cwd: staging,
      stdio: "pipe",
    });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
