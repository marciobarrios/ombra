import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isVersionLine } from "../registry/version-line.ts";

// Builds `@useombra/core` into `registry/core/dist`: one ES module and one declaration file per
// source module, not bundled, so the `import()` of the zoom and pull engines still loads them on
// first use. `pnpm pack` runs it through the package's `prepack`.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const core = path.join(root, "registry/core");

const RELATIVE_IMPORT = /(\bfrom\s*|\bimport\s*\(\s*|^import\s+)(["'])(\.\/[\w-]+)\2/gm;

/**
 * An emitted module as the package ships it. The source imports `./name`, which copied files need,
 * but Node's own ESM loader needs the extension. The last line names a registry release, which
 * says nothing about the package's version, so it goes.
 */
export function packagedModule(emitted: string): string {
  const lines = emitted
    .replace(RELATIVE_IMPORT, "$1$2$3.js$2")
    .split("\n")
    .filter((line) => !isVersionLine(line));

  return `${lines.join("\n").trimEnd()}\n`;
}

export function buildCorePackage(): void {
  const dist = path.join(core, "dist");

  rmSync(dist, { recursive: true, force: true });
  execFileSync(path.join(root, "node_modules/.bin/tsc"), ["-p", "tsconfig.build.json"], {
    cwd: core,
    stdio: "inherit",
  });

  for (const name of readdirSync(dist)) {
    const file = path.join(dist, name);

    writeFileSync(file, packagedModule(readFileSync(file, "utf8")));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildCorePackage();
