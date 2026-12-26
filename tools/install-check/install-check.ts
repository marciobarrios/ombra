/**
 * Runs each registry item's install snippet in a fresh consumer project, then typechecks the
 * installed files and the item's docs example with TypeScript 5, 6 and 7. An example item is
 * its own docs example, and its Next.js pages are copied in, since shadcn writes pages only
 * into a Next.js project.
 *
 * Every item installs into a project on shadcn's Base UI base. The library items also install
 * into one on its UI SDK base, which ships `@ui-sdk/react` and no Base UI, so `shadcn add` must
 * bring in `@base-ui/react` itself. Examples add nothing base-specific, so they skip that run.
 *
 * The snippet is `shadcn add <origin>/r/<item>.json`. Here the origin is a local server for a
 * fresh `shadcn build`, and the consumer mirrors create-vite's React template: no `@types/node`,
 * since registry code must compile without it. shadcn fetches the `utils` dependency from its own
 * registry and installs packages with npm, so this needs the network. The local server rewrites
 * `registryDependencies` on the docs site to itself, so nothing comes from the deployed registry.
 *
 * The items import `@useombra/core`, which npm serves. `--core released`, the default, installs the
 * published version in the range registry.json declares, as a user gets it. `--core checkout`
 * installs a tarball packed from this checkout instead, to check a core change before its release.
 * The copied core files (`ombra-core`, `ombra-morph`) come from the same source either way. Adding
 * `ombra-core` also checks the copy-only setup the docs describe: every library item, with the
 * imports pointed at the copied files and the package uninstalled.
 *
 * The install matrix then adds every item at once to each project setup in `fixtures.ts`
 * (Next.js with and without `src/`, Vite, custom aliases, the Radix base, React Router, shadcn's
 * monorepo template), renders a gallery and every installed example on one page (a Server Component
 * in Next.js), runs the project's typecheck, production build and lint, then serves the build and
 * runs `smoke.ts` on Chromium and WebKit, which Playwright must have installed.
 *
 * On the Base UI base, the items check also compares what `shadcn add --dry-run` reports before the
 * install (files, targets, dependencies, CSS) and what `shadcn add --diff` reports after it (shadcn
 * shows the first 5 files, which should be unchanged) with the item's snapshot in `snapshots/`. A change to an item's layout fails
 * until the snapshot is updated on purpose with `--update-snapshots`. It also adds each item a
 * second time and fails if that changes a file. The copied core items' snapshots list this
 * checkout's files, so only `--core checkout` compares them.
 *
 * The Svelte items install the same way, with shadcn-svelte, into the Vite and SvelteKit projects of
 * `svelte.ts`, and the Vue items, with shadcn-vue, into the Vite and Nuxt projects of `vue.ts`.
 *
 * Usage: `pnpm test:install [items | <fixture>...] [--item <name>] [--core released | checkout]
 * [--update-snapshots] [--concurrency <n>] [--shard <n>/<total>]`. With no target it runs the items
 * check and every fixture. `--item` limits the items check to one item. The items check runs up to
 * four installs at a time, or `--concurrency`, and `--shard` runs one part of it, as CI does. Each
 * starts from a copy of a consumer whose own packages were installed once per base.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  constants,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { cp } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { buildRegistry } from "../registry/build.ts";
import { COPIED_CORE_ITEMS, CORE_PACKAGE, coreDependency } from "../registry/core-source.ts";
import type { CoreSource } from "../registry/core-source.ts";
import { buildLayerRegistry } from "../registry/layers.ts";
import { compilers, fixtures, isFixtureName } from "./fixtures.ts";
import type { Fixture, FixtureName, JsonValue } from "./fixtures.ts";
import { checkLayerFixture, isLayerFixtureName, layerFixtureNames } from "./layer-check.ts";
import { parseShard, runPool, shardOf } from "./pool.ts";
import { changedFiles, run, snapshot } from "./project.ts";
import { smokeGalleryLabel, smokeTest } from "./smoke.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const shadcn = path.join(root, "node_modules/.bin/shadcn");
const examples = path.join(root, "apps/docs/examples");
const snapshots = path.join(root, "tools/install-check/snapshots");

/** Where the docs site serves the registry; items name each other by URLs under it. */
const publishedRegistry = "https://www.useombra.dev/r/";

/**
 * The shadcn bases a consumer may start from, as `shadcn init -b <base> -p nova` sets them up:
 * the style it writes to components.json and the packages it installs besides React.
 */
const bases = {
  base: { label: "Base UI", style: "base-nova", dependencies: {} },
  "ui-sdk": {
    label: "UI SDK",
    style: "ui-sdk-nova",
    dependencies: { "@ui-sdk/core": "0.1.0-beta.24", "@ui-sdk/react": "0.1.0-beta.24" },
  },
} as const;

type Base = keyof typeof bases;

type RegistryItem = {
  name: string;
  type: string;
  dependencies?: string[];
  files: { path: string; type: string; target: string }[];
};

// SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI;
// these fields are a subset of that schema.
const registry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8")) as {
  items: RegistryItem[];
};

/**
 * What `shadcn add` reports for an item, without what changes between runs: the local server's
 * origin reads as the published registry, a tarball of the core as the range it stands in for, and
 * trailing spaces go.
 */
function snapshotText(origin: string, dryRun: string, diff: string): string {
  const clean = (output: string) =>
    output
      .replaceAll(coreSpec, coreDependency())
      .replaceAll(origin, publishedRegistry.slice(0, -"/r/".length))
      .split("\n")
      .map((line) => line.trimEnd())
      .join("\n")
      .trim();

  return `$ shadcn add --dry-run (before the install)\n${clean(dryRun)}\n\n$ shadcn add --diff (after the install)\n${clean(diff)}\n`;
}

/** Compares the item's snapshot, or writes it with `--update-snapshots`. */
function checkSnapshot(item: string, actual: string): void {
  if (coreSource === "released" && COPIED_CORE_ITEMS.includes(item)) return;

  const file = path.join(snapshots, `${item}.txt`);

  if (options["update-snapshots"]) {
    mkdirSync(snapshots, { recursive: true });
    writeFileSync(file, actual);

    return;
  }

  if (!existsSync(file)) {
    throw new Error(
      `${item} has no snapshot. Run \`pnpm test:install items --item ${item} --update-snapshots\` and commit it.`,
    );
  }

  const expected = readFileSync(file, "utf8");

  if (expected === actual) return;

  const received = path.join(mkdtempSync(path.join(tmpdir(), `${item}-snapshot-`)), `${item}.txt`);

  writeFileSync(received, actual);

  const diff = spawnSync("git", ["diff", "--no-index", "--no-color", file, received], {
    encoding: "utf8",
  }).stdout;

  throw new Error(
    `What \`shadcn add\` installs for ${item} changed:\n${diff}\nIf the change is intended, run \`pnpm test:install items --item ${item} --update-snapshots\` and commit the snapshot.`,
  );
}

function writeConsumer(dir: string, base: Base): void {
  const json = (file: string, value: JsonValue) =>
    writeFileSync(path.join(dir, file), `${JSON.stringify(value, null, 2)}\n`);

  json("package.json", {
    name: "ombra-consumer",
    private: true,
    type: "module",
    dependencies: { react: "19.3.1", "react-dom": "19.3.1", ...bases[base].dependencies },
    devDependencies: {
      "@types/react": "19.3.3",
      "@types/react-dom": "19.3.0",
      tailwindcss: "4.3.5",
      ...Object.fromEntries(
        Object.entries(compilers).map(([alias, version]) => [alias, `npm:typescript@${version}`]),
      ),
    },
  });
  json("components.json", {
    $schema: "https://ui.shadcn.com/schema.json",
    style: bases[base].style,
    rsc: false,
    tsx: true,
    tailwind: {
      config: "",
      css: "src/index.css",
      baseColor: "neutral",
      cssVariables: true,
      prefix: "",
    },
    iconLibrary: "lucide",
    aliases: {
      components: "@/components",
      utils: "@/lib/utils",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
    },
  });
  // create-vite's tsconfig.app.json for React, with `types` emptied (no Vite installed here),
  // `strict` and the options in fixtures.ts on, and the `@/` alias shadcn's setup adds. `DOM.Iterable` is listed as the
  // template did while it shipped TypeScript 5; from 6 on, `DOM` includes it.
  json("tsconfig.json", {
    compilerOptions: {
      target: "es2023",
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "esnext",
      types: [],
      skipLibCheck: true,
      moduleResolution: "bundler",
      allowImportingTsExtensions: true,
      verbatimModuleSyntax: true,
      moduleDetection: "force",
      noEmit: true,
      jsx: "react-jsx",
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      erasableSyntaxOnly: true,
      noFallthroughCasesInSwitch: true,
      // Stricter than the template; consumers turn these on, so Ombra must compile with them.
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      paths: { "@/*": ["./src/*"] },
    },
    include: ["src"],
  });
  mkdirSync(path.join(dir, "src"));
  writeFileSync(path.join(dir, "src/index.css"), '@import "tailwindcss";\n');
}

/**
 * Where a file lands, from the folder the project's `@/` or `~/` alias points at. A target such
 * as `@components/ombra/ombra.tsx` goes in the folder the `components` alias resolves to.
 */
function installedPath(dir: string, src: string, target: string): string {
  return path.join(dir, src, target.replace(/^@components\//, "components/"));
}

/**
 * The setup for owning every line: every library item, then the steps the installation guide gives.
 * Fails if anything still needs the package.
 */
async function copyCoreInstead(dir: string, origin: string): Promise<void> {
  const library = registry.items.filter((item) => item.type !== "registry:example");
  const folder = path.join(dir, "src/components/ombra");

  await run(
    shadcn,
    ["add", ...library.map((item) => `${origin}/r/${item.name}.json`), "--yes", "--overwrite"],
    dir,
  );

  for (const name of readdirSync(folder)) {
    const file = path.join(folder, name);

    writeFileSync(file, readFileSync(file, "utf8").replaceAll(`${CORE_PACKAGE}/`, "./"));
  }

  await run("npm", ["uninstall", CORE_PACKAGE, "--no-audit", "--no-fund"], dir);

  if (existsSync(path.join(dir, "node_modules", CORE_PACKAGE))) {
    throw new Error(`${CORE_PACKAGE} is still installed`);
  }
}

const consumers = new Map<Base, Promise<string>>();

/**
 * A consumer on `base` with its packages installed and no item added. It is the same for every item,
 * so npm installs it once, for the first check that asks, and each check works in a copy.
 */
function installedConsumer(base: Base): Promise<string> {
  const install = async () => {
    const dir = path.join(out, "consumers", base);

    mkdirSync(dir, { recursive: true });
    writeConsumer(dir, base);
    await run("npm", ["install", "--no-audit", "--no-fund"], dir);

    return dir;
  };

  const consumer = consumers.get(base) ?? install();

  consumers.set(base, consumer);

  return consumer;
}

async function checkItem(item: RegistryItem, base: Base, origin: string): Promise<void> {
  const dir = mkdtempSync(path.join(tmpdir(), `${item.name}-${base}-consumer-`));

  try {
    // The links in `node_modules/.bin` are relative, and must stay so to point into the copy. The
    // file system shares the copied blocks where it can (Btrfs, XFS, APFS).
    await cp(await installedConsumer(base), dir, {
      recursive: true,
      verbatimSymlinks: true,
      mode: constants.COPYFILE_FICLONE,
    });

    const url = `${origin}/r/${item.name}.json`;
    // The spinner writes to stderr, so the report is stdout alone.
    const report = (flag: string) => run(shadcn, ["add", url, flag], dir, { stdoutOnly: true });
    const dryRun = base === "base" ? await report("--dry-run") : "";

    await run(shadcn, ["add", url, "--yes"], dir);

    if (base === "base")
      checkSnapshot(item.name, snapshotText(origin, dryRun, await report("--diff")));

    // Adding an installed item again, as an upgrade does, must leave an unedited project as it
    // was: no file written twice by two items, and no CSS rule appended a second time.
    if (base === "base") {
      const installed = snapshot(dir);
      await run(shadcn, ["add", `${origin}/r/${item.name}.json`, "--yes", "--overwrite"], dir);
      const changed = changedFiles(installed, snapshot(dir));

      if (changed.length > 0) {
        throw new Error(`Adding ${item.name} again changed ${changed.join(", ")}`);
      }
    }

    for (const file of item.files) {
      const installed = installedPath(dir, "src", file.target);

      // shadcn writes a page only into a Next.js project. Copy it in, so it typechecks
      // against the files the item did install.
      if (file.type === "registry:page") {
        mkdirSync(path.dirname(installed), { recursive: true });
        cpSync(path.join(root, file.path), installed);
      } else if (!existsSync(installed)) {
        throw new Error(`${file.target} was not installed`);
      }
    }

    // The core's source has no docs page, so it has no docs example.
    if (item.type !== "registry:example" && item.name !== "ombra-core") {
      const usage = path.join(dir, "src/usage");
      mkdirSync(usage);
      cpSync(path.join(examples, `${item.name}.tsx`), path.join(usage, `${item.name}.tsx`));
    }

    const typecheck = async () => {
      for (const alias of Object.keys(compilers)) {
        await run("node", [path.join(dir, "node_modules", alias, "bin/tsc"), "-p", "."], dir);
      }
    };

    await typecheck();

    if (item.name === "ombra-core") {
      await copyCoreInstead(dir, origin);
      await typecheck();
      console.log(`✔ copy-only (${bases[base].label}): every library item, without the package`);
    }

    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${item.name} (${bases[base].label}): installs and typechecks with TypeScript ${Object.values(compilers).join(", ")}`,
    );
  } catch (error) {
    throw new Error(`${item.name} on ${bases[base].label} (consumer kept at ${dir})`, {
      cause: error,
    });
  }
}

/**
 * A page that renders the smoke gallery, the gallery with each layout item, then every component
 * the installed examples export without props. In a Next.js fixture it is a Server Component: it
 * renders `OmbraGallery`, its layouts and the examples straight from the server, so a needed `"use client"` missing from an item fails
 * the build. Elsewhere it is an ordinary client module.
 */
function examplesPage(fixture: Fixture, dir: string, installed: readonly string[]): string {
  const from = path.dirname(path.join(dir, fixture.entry));

  const specifier = (file: string) =>
    `./${path.relative(from, path.join(dir, fixture.src, file)).replace(/\.tsx?$/, "")}`;

  const imports = [
    `import { OmbraBento } from "${specifier("components/ombra/ombra-bento.tsx")}";`,
    `import { OmbraGallery } from "${specifier("components/ombra/ombra-gallery.tsx")}";`,
    `import { OmbraMosaic } from "${specifier("components/ombra/ombra-mosaic.tsx")}";`,
    `import { photos } from "${specifier("components/ombra/examples/photos.ts")}";`,
  ];

  const elements: string[] = [];

  for (const file of installed) {
    const names = [
      ...readFileSync(file, "utf8").matchAll(/^export function ([A-Z]\w*)\(\)/gm),
    ].flatMap((match) => match.slice(1));

    // An example the page cannot render would build without being bundled.
    if (names.length === 0) {
      throw new Error(`${file} exports no component without props for the examples page`);
    }

    imports.push(
      `import { ${names.join(", ")} } from "${specifier(path.relative(path.join(dir, fixture.src), file))}";`,
    );
    elements.push(...names.map((name) => `      <${name} />`));
  }

  return `${fixture.next ? "" : '"use client";\n\n'}${imports.join("\n")}

const smokeItems = photos.slice(0, 3).map((photo) => ({
  ...photo,
  frame: \`\${photo.width} / \${photo.height}\`,
}));

export function OmbraExamples() {
  return (
    <main>
      <section aria-label="${smokeGalleryLabel}">
        <OmbraGallery items={smokeItems} />
      </section>
      <OmbraGallery items={smokeItems}>
        <OmbraBento />
      </OmbraGallery>
      <OmbraGallery items={smokeItems}>
        <OmbraMosaic />
      </OmbraGallery>
${elements.join("\n")}
    </main>
  );
}
`;
}

async function checkFixture(name: FixtureName, origin: string): Promise<void> {
  const fixture = fixtures[name];
  const dir = mkdtempSync(path.join(tmpdir(), `ombra-${name}-fixture-`));

  // A Next.js-only item (it depends on `next`) belongs only in a Next.js app.
  const items = registry.items.filter(
    (item) => fixture.next || !item.dependencies?.includes("next"),
  );

  // The app a monorepo adds items to; the project itself everywhere else.
  const app = path.join(dir, fixture.app);

  const step = async (args: readonly string[], cwd = app) => {
    console.log(`  ${name}: ${args.join(" ")}`);

    const [command = "", ...rest] = args;

    await run(command, rest, cwd);
  };

  try {
    fixture.write(dir);
    await step(fixture.install, dir);
    console.log(`  ${name}: shadcn add (${items.length} items)`);
    await run(
      shadcn,
      ["add", ...items.map((item) => `${origin}/r/${item.name}.json`), "--yes", "--overwrite"],
      app,
    );

    const installed = new Set<string>();

    for (const item of items) {
      // An example that ships pages renders through them; its components need their routes.
      const routed = item.files.some((file) => file.type === "registry:page");

      for (const file of item.files) {
        const where = installedPath(dir, fixture.src, file.target);

        if (!existsSync(where)) throw new Error(`${item.name}: ${file.target} was not installed`);

        if (!routed && file.type === "registry:example" && where.endsWith(".tsx")) {
          installed.add(where);
        }
      }
    }

    writeFileSync(path.join(dir, fixture.entry), examplesPage(fixture, dir, [...installed]));

    // The examples' media are files on the docs site, at the same paths.
    for (const media of ["photos", "videos"]) {
      cpSync(path.join(root, "apps/docs/public", media), path.join(app, "public", media), {
        recursive: true,
      });
    }

    for (const command of fixture.commands) {
      await step(command.map((arg) => (arg === CORE_PACKAGE ? coreSpec : arg)));
    }

    await smokeTest(app, fixture.serve, (line) => console.log(`  ${name}: ${line}`));

    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${fixture.label}: ${items.length} items install, pass ${fixture.commands.map((command) => command.slice(1).join(" ")).join(", ")}, and open, browse and close on Chromium and WebKit`,
    );
  } catch (error) {
    throw new Error(`${fixture.label} (project kept at ${dir})`, { cause: error });
  }
}

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    item: { type: "string" },
    core: { type: "string", default: "released" },
    "update-snapshots": { type: "boolean" },
    concurrency: { type: "string", default: String(Math.min(4, availableParallelism())) },
    shard: { type: "string", default: "1/1" },
  },
});

const fixtureNames = [...Object.keys(fixtures).filter(isFixtureName), ...layerFixtureNames];

for (const target of positionals) {
  if (target !== "items" && !isFixtureName(target) && !isLayerFixtureName(target)) {
    throw new Error(`Unknown target ${target}. Use items or one of: ${fixtureNames.join(", ")}`);
  }
}

if (options.item !== undefined && !registry.items.some((item) => item.name === options.item)) {
  throw new Error(`Unknown item ${options.item}.`);
}

if (options.core !== "released" && options.core !== "checkout") {
  throw new Error(`Unknown core ${options.core}. Use released or checkout.`);
}

const concurrency = Number(options.concurrency);

if (!Number.isInteger(concurrency) || concurrency < 1) {
  throw new Error(`--concurrency must be a whole number from 1, not ${options.concurrency}.`);
}

const shard = parseShard(options.shard);
const coreSource: CoreSource = options.core;
const targets = positionals.length > 0 ? positionals : ["items", ...fixtureNames];
const out = mkdtempSync(path.join(tmpdir(), "ombra-registry-"));

buildRegistry(path.join(out, "r"), coreSource);

buildLayerRegistry("svelte", path.join(out, "r/svelte"));

buildLayerRegistry("vue", path.join(out, "r/vue"));

const tarball = "useombra-core.tgz";

if (coreSource === "checkout") {
  execFileSync("pnpm", ["pack", "--out", path.join(out, tarball)], {
    cwd: path.join(root, "registry/core"),
    stdio: "pipe",
  });
}

let origin = "";

/** What a consumer installs as the core: the declared range, or this checkout's tarball. */
let coreSpec = coreDependency();

const server = createServer((request, response) => {
  const file = path.join(out, path.normalize(new URL(request.url ?? "/", "http://x").pathname));

  if (!file.startsWith(out) || !existsSync(file)) {
    response.writeHead(404).end();

    return;
  }

  if (path.basename(file) === tarball) {
    response.writeHead(200, { "content-type": "application/octet-stream" }).end(readFileSync(file));

    return;
  }

  response
    .writeHead(200, { "content-type": "application/json" })
    .end(
      readFileSync(file, "utf8")
        .replaceAll(publishedRegistry, `${origin}/r/`)
        .replaceAll(`"${coreDependency()}"`, JSON.stringify(coreSpec)),
    );
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

// SAFETY: a server listening on a TCP port reports an AddressInfo, not a pipe name.
const { port } = server.address() as AddressInfo;

origin = `http://127.0.0.1:${port}`;

if (coreSource === "checkout") coreSpec = `${CORE_PACKAGE}@${origin}/${tarball}`;

try {
  for (const target of targets) {
    if (isFixtureName(target)) {
      await checkFixture(target, origin);
      continue;
    }

    if (isLayerFixtureName(target)) {
      await checkLayerFixture(target, `${origin}/r`);
      continue;
    }

    const checks = registry.items
      .filter((item) => options.item === undefined || item.name === options.item)
      .flatMap((item) => [
        () => checkItem(item, "base", origin),
        ...(item.type === "registry:example" ? [] : [() => checkItem(item, "ui-sdk", origin)]),
      ]);

    // Each check has a project folder of its own, so they share only the npm cache and the server.
    await runPool(shardOf(checks, shard), concurrency);

    // A snapshot whose item is gone would never be compared again.
    const names = new Set(registry.items.map((item) => `${item.name}.txt`));

    const stale = existsSync(snapshots)
      ? readdirSync(snapshots).filter((file) => !names.has(file))
      : [];

    if (options["update-snapshots"] && options.item === undefined) {
      for (const file of stale) rmSync(path.join(snapshots, file));
    } else if (stale.length > 0) {
      throw new Error(
        `No registry item for the snapshots ${stale.join(", ")}. Delete them, or run \`pnpm test:install items --update-snapshots\`.`,
      );
    }
  }
} finally {
  server.close();
  rmSync(out, { recursive: true, force: true });
}
