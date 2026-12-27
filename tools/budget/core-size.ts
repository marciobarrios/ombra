import { transform } from "@solidjs/compiler";
import { build } from "esbuild";
import type { Plugin } from "esbuild";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { compile } from "svelte/compiler";
import { compileScript, parse, registerTS } from "vue/compiler-sfc";

import { CORE_GZIP_LIMIT_BYTES } from "./limits.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const registryDir = path.join(root, "registry/ombra");

const coreDir = path.join(root, "registry/core/src");

const svelteDir = path.join(root, "registry/svelte/src");

const vueDir = path.join(root, "registry/vue/src");

const solidDir = path.join(root, "registry/solid/src");

const webDir = path.join(root, "registry/web/src");

/**
 * The two recipes are the public entry of the `ombra` item. Bundling them pulls in the
 * viewer, the morph, pull, and zoom. Packages stay external, so React, Base UI, and `cn`
 * are not part of the number.
 */
const ENTRY = `import { OmbraGallery } from "./ombra-gallery.tsx";
import { OmbraAlbum } from "./ombra-album.tsx";
export { OmbraGallery, OmbraAlbum };
`;

/** The same two recipes in the Svelte layer. */
const SVELTE_ENTRY = `import OmbraGallery from "./ombra-gallery.svelte";
import OmbraAlbum from "./ombra-album.svelte";
export { OmbraGallery, OmbraAlbum };
`;

/** Compiles `.svelte` files as a production build does. Svelte strips their TypeScript itself. */
const sveltePlugin: Plugin = {
  name: "svelte",
  setup({ onLoad }) {
    onLoad({ filter: /\.svelte$/ }, ({ path: file }) => ({
      contents: compile(readFileSync(file, "utf8"), { filename: file, generate: "client" }).js.code,
      loader: "js",
    }));
  },
};

/** The same two recipes in the Vue layer. */
const VUE_ENTRY = `import OmbraGallery from "./ombra-gallery.vue";
import OmbraAlbum from "./ombra-album.vue";
export { OmbraGallery, OmbraAlbum };
`;

// Vue reads props typed in another file with TypeScript. TypeScript 7.0 has no API for that, so
// this takes the TypeScript 6 the Vue layer type-checks with.
registerTS(() => createRequire(path.join(vueDir, "../package.json"))("typescript"));

/** Compiles `.vue` files as a production build does, the template inside the script. */
const vuePlugin: Plugin = {
  name: "vue",
  setup({ onLoad }) {
    onLoad({ filter: /\.vue$/ }, ({ path: file }) => {
      const { descriptor, errors } = parse(readFileSync(file, "utf8"), { filename: file });

      if (errors[0]) throw errors[0];

      const { content } = compileScript(descriptor, {
        // Only scoped styles use it, and the layer has none.
        id: "ombra",
        inlineTemplate: true,
        isProd: true,
        fs: { fileExists: existsSync, readFile: (name) => readFileSync(name, "utf8") },
      });

      return { contents: content, loader: "ts" };
    });
  },
};

/** The same two recipes in the Solid layer. */
const SOLID_ENTRY = `import { OmbraGallery } from "./ombra-gallery.tsx";
import { OmbraAlbum } from "./ombra-album.tsx";
export { OmbraGallery, OmbraAlbum };
`;

/** Compiles the Solid layer's `.tsx` files as a production build does, for a page with no server. */
const solidPlugin: Plugin = {
  name: "solid",
  setup({ onLoad }) {
    onLoad({ filter: /registry\/solid\/src\/.*\.tsx$/ }, ({ path: file }) => ({
      contents: transform(readFileSync(file, "utf8"), { filename: file, generate: "dom" }).code,
      loader: "ts",
    }));
  },
};

export type CoreMeasurement = {
  /** Gzip of the chunks a page loads with the gallery, before any gesture. The budget's number. */
  gzipBytes: number;
  minifiedBytes: number;
  /** Gzip of every chunk, the ones loaded on first use included. */
  totalGzipBytes: number;
  /**
   * Gzip of the framework-free core alone: every export of every module the recipes load, the
   * ones loaded on first use included. What another framework's layer would start from.
   */
  coreGzipBytes: number;
  /** Gzip of the React layer alone: the same recipes with `@useombra/core` left external. */
  reactGzipBytes: number;
  /** Gzip of the Svelte layer alone: its gallery and album, with `@useombra/core` left external. */
  svelteGzipBytes: number;
  /** Gzip of the Vue layer alone: its gallery and album, with `@useombra/core` left external. */
  vueGzipBytes: number;
  /** Gzip of the Solid layer alone: its gallery and album, with `@useombra/core` left external. */
  solidGzipBytes: number;
  /** Gzip of every custom element, as `@useombra/web` registers them, with its packages external. */
  webGzipBytes: number;
  /** Registry files that ended up in the up-front chunks but should load on first use. */
  eagerLazyFiles: readonly string[];
  limitBytes: number;
  banned: readonly string[];
};

/** Files `import()` loads on first use (MAR-600). None of them may reach the up-front chunks. */
export const LAZY_FILES = ["zoom-engine.ts", "pull-engine.ts"] as const;

/** Specifiers that would put an animation library in the core. */
export function isBannedSpecifier(specifier: string): boolean {
  if (specifier === "motion" || specifier.startsWith("motion/")) return true;

  if (specifier === "framer-motion" || specifier.startsWith("framer-motion/")) return true;

  if (specifier === "gsap" || specifier.startsWith("gsap/")) return true;

  if (specifier === "animejs" || specifier.startsWith("animejs/")) return true;

  if (specifier === "popmotion" || specifier.startsWith("popmotion/")) return true;

  return specifier.startsWith("@react-spring/");
}

const IMPORT_SPECIFIER = /(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g;

function specifiersIn(source: string): string[] {
  const found: string[] = [];

  for (const match of source.matchAll(IMPORT_SPECIFIER)) {
    const specifier = match[1];

    if (specifier) found.push(specifier);
  }

  return found;
}

function bannedInRegistry(): string[] {
  const banned: string[] = [];

  for (const directory of [registryDir, coreDir, svelteDir, vueDir, solidDir, webDir]) {
    for (const file of readdirSync(directory)) {
      if (!/\.(tsx?|svelte|vue)$/.test(file)) continue;

      for (const specifier of specifiersIn(readFileSync(path.join(directory, file), "utf8"))) {
        if (isBannedSpecifier(specifier)) banned.push(specifier);
      }
    }
  }

  for (const file of [
    "registry.json",
    "registry/solid/registry.json",
    "registry/svelte/registry.json",
    "registry/vue/registry.json",
  ]) {
    for (const specifier of dependencySpecifiers(readFileSync(path.join(root, file), "utf8"))) {
      if (isBannedSpecifier(specifier)) banned.push(specifier);
    }
  }

  return [...new Set(banned)];
}

/** String entries of every `"dependencies"` array. Registry dependencies are package names, not objects. */
function dependencySpecifiers(source: string): string[] {
  const found: string[] = [];

  for (const match of source.matchAll(/"dependencies"\s*:\s*\[([\s\S]*?)\]/g)) {
    const body = match[1] ?? "";

    for (const item of body.matchAll(/"([^"]+)"/g)) {
      const specifier = item[1];

      if (specifier) found.push(specifier);
    }
  }

  return found;
}

/** Bundles an entry the way the budget counts it. The core is bundled in, or left external. */
function bundle(contents: string, core: "bundled" | "external", resolveDir = registryDir) {
  return build({
    stdin: {
      contents,
      resolveDir,
      sourcefile: "core-entry.ts",
      loader: "ts",
    },
    bundle: true,
    splitting: true,
    outdir: path.join(root, "core-size-out"),
    minify: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    packages: "external",
    alias: core === "bundled" ? { "@useombra/core": coreDir } : {},
    write: false,
    jsx: "automatic",
    plugins: [sveltePlugin, vuePlugin, solidPlugin],
    legalComments: "none",
    metafile: true,
    absWorkingDir: root,
  });
}

/** Gzip of every chunk of a bundle, compressed as one file. */
function gzipOf(outputs: readonly { contents: Uint8Array }[]): number {
  return gzipSync(Buffer.concat(outputs.map((file) => file.contents)), { level: 9 }).length;
}

export async function measureCore(): Promise<CoreMeasurement> {
  const result = await bundle(ENTRY, "bundled");

  const { metafile } = result;

  if (!metafile) throw new Error("esbuild wrote no metafile");

  const outputs = Object.entries(metafile.outputs);
  const entry = outputs.find(([, output]) => output.entryPoint !== undefined);

  if (!entry) throw new Error("esbuild produced no core bundle");

  // The entry and every chunk it imports statically load with the page. Chunks behind an
  // `import()` load on first use.
  const upFront = new Set<string>();
  const pending = [entry[0]];

  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (upFront.has(file)) continue;

    upFront.add(file);

    for (const imported of metafile.outputs[file]?.imports ?? []) {
      if (!imported.external && imported.kind === "import-statement") pending.push(imported.path);
    }
  }

  const inputsOf = (files: Iterable<string>) =>
    [...files].flatMap((file) => Object.keys(metafile.outputs[file]?.inputs ?? {}));

  const everything = inputsOf(Object.keys(metafile.outputs));

  if (!everything.some((file) => file.endsWith("zoom-engine.ts"))) {
    throw new Error("The core bundle did not include zoom, so the size would under-count.");
  }

  if (!everything.some((file) => file.endsWith("ombra-viewer.tsx"))) {
    throw new Error("The core bundle did not include the viewer, so the size would under-count.");
  }

  const coreModules = [
    ...new Set(everything.filter((file) => path.resolve(root, file).startsWith(coreDir))),
  ].sort();

  const core = await bundle(
    coreModules
      .map((file) => `export * from ${JSON.stringify(path.resolve(root, file))};`)
      .join("\n"),
    "bundled",
  );

  const react = await bundle(ENTRY, "external");
  const svelte = await bundle(SVELTE_ENTRY, "external", svelteDir);
  const vue = await bundle(VUE_ENTRY, "external", vueDir);
  const solid = await bundle(SOLID_ENTRY, "external", solidDir);
  const web = await bundle(`export * from "./index.ts";`, "external", webDir);

  const eagerLazyFiles = inputsOf(upFront)
    .map((file) => path.basename(file))
    .filter((file) => LAZY_FILES.some((lazy) => lazy === file));

  const contentsOf = (files: Iterable<string>) => {
    const wanted = new Set([...files].map((file) => path.resolve(root, file)));

    return Buffer.concat(
      (result.outputFiles ?? [])
        .filter((file) => wanted.has(file.path))
        .map((file) => file.contents),
    );
  };

  // Gzipped as one file, the way an app's bundler serves them next to its own code. Gzipping
  // each chunk on its own would also count the extra chunks that esbuild's splitting makes
  // for modules shared between the up-front and lazy code.
  const upFrontCode = contentsOf(upFront);
  const allCode = contentsOf(Object.keys(metafile.outputs));

  const banned = bannedInRegistry();

  for (const [, file] of outputs) {
    for (const imported of file.imports) {
      if (imported.external && isBannedSpecifier(imported.path)) banned.push(imported.path);
    }
  }

  return {
    gzipBytes: gzipSync(upFrontCode, { level: 9 }).length,
    minifiedBytes: upFrontCode.length,
    totalGzipBytes: gzipSync(allCode, { level: 9 }).length,
    coreGzipBytes: gzipOf(core.outputFiles ?? []),
    reactGzipBytes: gzipOf(react.outputFiles ?? []),
    svelteGzipBytes: gzipOf(svelte.outputFiles ?? []),
    vueGzipBytes: gzipOf(vue.outputFiles ?? []),
    solidGzipBytes: gzipOf(solid.outputFiles ?? []),
    webGzipBytes: gzipOf(web.outputFiles ?? []),
    eagerLazyFiles: [...new Set(eagerLazyFiles)],
    limitBytes: CORE_GZIP_LIMIT_BYTES,
    banned: [...new Set(banned)],
  };
}

export function assertWithinBudget(measurement: CoreMeasurement): void {
  if (measurement.banned.length > 0) {
    throw new Error(
      `The core imports an animation library (${measurement.banned.join(", ")}). The core stays on WAAPI and CSS.`,
    );
  }

  if (measurement.eagerLazyFiles.length > 0) {
    throw new Error(
      `${measurement.eagerLazyFiles.join(", ")} landed in the up-front chunks. A static import pulls it in: load it with import() only.`,
    );
  }

  if (measurement.gzipBytes > measurement.limitBytes) {
    throw new Error(
      `Core JavaScript is ${formatBytes(measurement.gzipBytes)} bytes gzipped, over the ${formatBytes(measurement.limitBytes)} byte (${formatKb(measurement.limitBytes)}) budget.`,
    );
  }
}

export function formatReport(measurement: CoreMeasurement): string {
  const status = measurement.gzipBytes > measurement.limitBytes ? "over budget" : "within budget";

  return [
    "Ombra core JavaScript",
    "  entry     OmbraGallery + OmbraAlbum",
    "  minify    esbuild, packages external (react, react-dom, @base-ui/react, cn)",
    `  minified  ${formatBytes(measurement.minifiedBytes)} bytes up front`,
    `  gzip      ${formatBytes(measurement.gzipBytes)} bytes up front (level 9)`,
    `  total     ${formatBytes(measurement.totalGzipBytes)} bytes gzip with ${LAZY_FILES.join(" and ")}, loaded on first use`,
    `  core      ${formatBytes(measurement.coreGzipBytes)} bytes gzip, @useombra/core alone`,
    `  react     ${formatBytes(measurement.reactGzipBytes)} bytes gzip, the React layer alone`,
    `  svelte    ${formatBytes(measurement.svelteGzipBytes)} bytes gzip, the Svelte layer alone`,
    `  vue       ${formatBytes(measurement.vueGzipBytes)} bytes gzip, the Vue layer alone`,
    `  solid     ${formatBytes(measurement.solidGzipBytes)} bytes gzip, the Solid layer alone`,
    `  web       ${formatBytes(measurement.webGzipBytes)} bytes gzip, the custom elements alone`,
    `  limit     ${formatBytes(measurement.limitBytes)} bytes (${formatKb(measurement.limitBytes)})`,
    `  libraries ${measurement.banned.length === 0 ? "none" : measurement.banned.join(", ")}`,
    `  status    ${status}`,
  ].join("\n");
}

function formatBytes(bytes: number): string {
  return bytes.toLocaleString("en-US");
}

function formatKb(bytes: number): string {
  return `${bytes / 1024} KB`;
}

const ranDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (ranDirectly) {
  const measurement = await measureCore();

  console.log(formatReport(measurement));

  try {
    assertWithinBudget(measurement);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
