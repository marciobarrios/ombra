import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { packagedModule } from "../core-package/build.ts";
import { plainStylesheet, TAILWIND_CSS } from "./styles.ts";

// Builds `@useombra/web` into `registry/web/dist`:
//
// - one ES module and one declaration file per source module, for a page with a bundler;
// - `cdn/ombra.js`, one file with everything it needs, for a page without one;
// - `ombra.css` and `tailwind.css`, for a page without Tailwind and one with it.
//
// `pnpm pack` runs it through the package's `prepack`.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const web = path.join(root, "registry/web");
const dist = path.join(web, "dist");

function buildModules(): void {
  const out = mkdtempSync(path.join(tmpdir(), "ombra-web-build-"));

  execFileSync(
    path.join(root, "node_modules/.bin/tsc"),
    ["-p", "tsconfig.build.json", "--outDir", out],
    { cwd: web, stdio: "inherit" },
  );

  // The compiler writes the core's modules too, which the package gets from npm.
  const layout = readdirSync(path.join(out, "ombra")).map((name) => path.join("ombra", name));
  const elements = readdirSync(path.join(out, "web/src")).map((name) => path.join("web/src", name));

  for (const file of [...layout, ...elements]) {
    const emitted = readFileSync(path.join(out, file), "utf8");

    writeFileSync(
      path.join(dist, path.basename(file)),
      packagedModule(emitted.replaceAll('"../../ombra/', '"./')),
    );
  }

  rmSync(out, { recursive: true, force: true });
}

/** The folder of the npm package a bundled file comes from, or null for a file of this repo. */
function packageFolder(file: string): string | null {
  const match = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(file);

  return match?.[1] ?? null;
}

/**
 * One file, the zoom and pull engines included: a CDN serves `@0.1` as the newest release it knows
 * of for each file, so an engine loaded later could come from another version.
 */
async function buildCdn(): Promise<void> {
  // SAFETY: the package's package.json is ours.
  const { version } = JSON.parse(readFileSync(path.join(web, "package.json"), "utf8")) as {
    version: string;
  };

  const { metafile } = await build({
    entryPoints: [path.join(web, "src/index.ts")],
    outfile: path.join(dist, "cdn/ombra.js"),
    bundle: true,
    minify: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    legalComments: "none",
    banner: { js: `/*! @useombra/web ${version}. Licences: LICENSES.txt, next to this file. */` },
    metafile: true,
    absWorkingDir: root,
  });

  const folders = new Set(
    Object.keys(metafile.inputs).flatMap((file) => packageFolder(file) ?? []),
  );

  // The licences of what the file holds ask for their text to go with it.
  const licences = [root, ...[...folders].map((folder) => path.join(root, folder))].map(
    (folder) => {
      const file = path.join(folder, "LICENSE");

      if (!existsSync(file))
        throw new Error(`${folder} has no LICENSE to ship with the CDN build.`);

      // SAFETY: every package has a name.
      const { name } = JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")) as {
        name: string;
      };

      return `${name}\n\n${readFileSync(file, "utf8").trim()}\n`;
    },
  );

  writeFileSync(path.join(dist, "cdn/LICENSES.txt"), licences.join(`\n${"-".repeat(80)}\n\n`));
}

export async function buildWebPackage(): Promise<void> {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(path.join(dist, "cdn"), { recursive: true });
  buildModules();
  await buildCdn();
  writeFileSync(path.join(dist, "tailwind.css"), TAILWIND_CSS);
  writeFileSync(path.join(dist, "ombra.css"), await plainStylesheet(dist));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildWebPackage();
