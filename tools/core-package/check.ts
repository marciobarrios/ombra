/**
 * Packs `@useombra/core` the way a release does and checks the tarball in a fresh project: every
 * module in `exports` typechecks with TypeScript 5, 6 and 7, with no `@types/node` and the
 * declarations themselves checked, and loads in Node's own ESM loader, as a server that leaves
 * packages unbundled does. It installs the compilers from npm, so it needs the network.
 *
 * Usage: `pnpm core:check [folder]`. With a folder, the tarball stays there; the release job
 * publishes that one.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compilers } from "../install-check/fixtures.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const core = path.join(root, "registry/core");

const run = (command: string, args: readonly string[], cwd: string) =>
  execFileSync(command, args, { cwd, stdio: "inherit" });

// SAFETY: the core's package.json is ours, and the unit project checks these fields.
const manifest = JSON.parse(readFileSync(path.join(core, "package.json"), "utf8")) as {
  name: string;
  version: string;
  exports: Record<string, string>;
};

const modules = Object.keys(manifest.exports).map((subpath) =>
  path.posix.join(manifest.name, subpath),
);

const consumer = mkdtempSync(path.join(tmpdir(), "ombra-core-consumer-"));
const out = path.resolve(process.argv[2] ?? consumer);

mkdirSync(out, { recursive: true });

const tarball = path.join(out, `useombra-core-${manifest.version}.tgz`);

run("pnpm", ["pack", "--out", tarball], core);

writeFileSync(
  path.join(consumer, "package.json"),
  JSON.stringify({
    private: true,
    type: "module",
    dependencies: { [manifest.name]: `file:${tarball}` },
    devDependencies: Object.fromEntries(
      Object.entries(compilers).map(([alias, version]) => [alias, `npm:typescript@${version}`]),
    ),
  }),
);

writeFileSync(
  path.join(consumer, "tsconfig.json"),
  JSON.stringify({
    compilerOptions: {
      target: "es2022",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      types: [],
      strict: true,
      exactOptionalPropertyTypes: true,
      noEmit: true,
    },
    files: ["imports.ts"],
  }),
);

writeFileSync(
  path.join(consumer, "imports.ts"),
  `${modules.map((name, i) => `import * as m${i} from "${name}";`).join("\n")}\n\nexport const modules = [${modules.map((_, i) => `m${i}`).join(", ")}];\n`,
);

writeFileSync(
  path.join(consumer, "load.js"),
  `for (const name of ${JSON.stringify(modules)}) await import(name);\n`,
);

run("npm", ["install", "--no-audit", "--no-fund"], consumer);

for (const [alias, version] of Object.entries(compilers)) {
  const tsc = path.join(consumer, "node_modules", alias, "bin/tsc");

  // A bundled app resolves the package one way, and code that Node runs itself the other.
  run("node", [tsc, "--module", "esnext", "--moduleResolution", "bundler"], consumer);
  run("node", [tsc, "--module", "nodenext", "--moduleResolution", "nodenext"], consumer);
  console.log(`✔ ${modules.length} modules typecheck with TypeScript ${version}`);
}

run("node", ["load.js"], consumer);

console.log(`✔ ${modules.length} modules load in Node`);

rmSync(consumer, { recursive: true, force: true });
