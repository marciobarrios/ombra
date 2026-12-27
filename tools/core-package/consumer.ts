import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compilers } from "../install-check/fixtures.ts";

// What the checks of the npm packages share: pack one as a release does, and use it from a fresh
// project. It installs from npm, so it needs the network.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const run = (command: string, args: readonly string[], cwd: string) =>
  execFileSync(command, args, { cwd, stdio: "inherit" });

export type PackedPackage = { name: string; version: string; tarball: string };

/** Packs a workspace package of `registry` into `out`. */
export function pack(folder: "core" | "web", out: string): PackedPackage {
  const directory = path.join(root, "registry", folder);

  // SAFETY: the package.json is ours, and publishing needs both fields.
  const { name, version } = JSON.parse(
    readFileSync(path.join(directory, "package.json"), "utf8"),
  ) as { name: string; version: string };

  const tarball = path.join(out, `useombra-${folder}-${version}.tgz`);

  mkdirSync(out, { recursive: true });
  run("pnpm", ["pack", "--out", tarball], directory);

  return { name, version, tarball };
}

/** A fresh project folder, gone once `check` returns. */
export async function inConsumer(check: (consumer: string) => Promise<void> | void) {
  const consumer = mkdtempSync(path.join(tmpdir(), "ombra-package-consumer-"));

  try {
    await check(consumer);
  } finally {
    rmSync(consumer, { recursive: true, force: true });
  }
}

export type ConsumerOptions = {
  consumer: string;
  packages: readonly PackedPackage[];
  /** What it installs besides the packages and the compilers. */
  devDependencies?: Readonly<Record<string, string>>;
  /** What the project imports, to load in Node and to typecheck. */
  modules: readonly string[];
  /** TypeScript that uses the modules further. */
  usage?: string;
};

/**
 * Installs the packages in the project. Every module typechecks with TypeScript 5, 6 and 7, with no
 * `@types/node`, and loads in Node's own ESM loader, as a server that leaves packages unbundled does.
 */
export function checkConsumer({
  consumer,
  packages,
  devDependencies = {},
  modules,
  usage = "",
}: ConsumerOptions): void {
  const write = (name: string, content: string) => {
    writeFileSync(path.join(consumer, name), content);
  };

  write(
    "package.json",
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: Object.fromEntries(
        packages.map(({ name, tarball }) => [name, `file:${tarball}`]),
      ),
      devDependencies: {
        ...devDependencies,
        ...Object.fromEntries(
          Object.entries(compilers).map(([alias, version]) => [alias, `npm:typescript@${version}`]),
        ),
      },
    }),
  );

  write(
    "tsconfig.json",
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

  write(
    "imports.ts",
    `${modules.map((name, i) => `import * as m${i} from "${name}";`).join("\n")}\n\nexport const modules = [${modules.map((_, i) => `m${i}`).join(", ")}];\n${usage}`,
  );

  write("load.js", `for (const name of ${JSON.stringify(modules)}) await import(name);\n`);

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
}
