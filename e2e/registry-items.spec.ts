import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

import { expect, test } from "@playwright/test";

import {
  examplePrompt,
  htmlExamplePrompt,
  htmlSetupPrompt,
  setupPrompt,
  upgradePrompt,
} from "../apps/docs/lib/agent-prompts.ts";
import { installation, quickStart } from "../apps/docs/lib/getting-started.ts";
import { exampleGuide, exampleNames, guideMarkdown } from "../apps/docs/lib/guides.ts";
import { listApiParts } from "../apps/docs/lib/item-surface.ts";
import { releases, upgrading, versionLineExample } from "../apps/docs/lib/upgrading.ts";
import { webComponents } from "../apps/docs/lib/web-components.ts";
import {
  MORPH_EASING,
  MORPHING_ATTRIBUTE,
  VIEW_TRANSITION_NAME,
} from "../registry/core/src/morph.ts";
import { buildRegistry } from "../tools/registry/build.ts";
import { COPIED_CORE_ITEMS, coreDependency, newestInRange } from "../tools/registry/core-source.ts";
import { buildLayerRegistry, layerRegistry } from "../tools/registry/layers.ts";
import {
  lastLine,
  layerVersionLine,
  ombraVersion,
  stampedFiles,
  versionLine,
} from "../tools/registry/version-line.ts";

type RegistryFile = { path: string; type: string; target?: string; content?: string };

type RegistryItem = {
  name: string;
  type: string;
  title?: string;
  description?: string;
  docs?: string;
  dependencies?: string[];
  registryDependencies?: string[];
  css?: object;
  files: RegistryFile[];
};

const constraints = [
  "The trigger image needs a laid-out size and object-fit so the morph has a box.",
  "Do not clip or skew the trigger or its ancestors. A rotated trigger is fine.",
  "flip is the default engine, and reduced motion forces fade.",
  "Dependencies are React, @base-ui/react, @useombra/core, and cn. Do not add an animation library.",
];

const root = join(import.meta.dirname, "..");

// SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI;
// these fields are a subset of that schema.
const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8")) as {
  items: RegistryItem[];
};

const core = registry.items.find((item) => item.name === "ombra");

const isExample = (item: RegistryItem) => item.type === "registry:example";

/** Everything a source file imports or re-exports, types and `import()` included. */
function importedSpecifiers(source: string): string[] {
  const specifiers = source.matchAll(
    /(?:^\s*(?:import|export|\}).*\bfrom\s*|^\s*import\s*|\b(?:import|require)\(\s*)["']([^"']+)["']/gm,
  );

  return [...specifiers].flatMap(([, specifier]) => specifier ?? []);
}

/** Where an import lands in the repo: a relative path, or a registry file by its `@/` alias. */
function importedPath(file: string, specifier: string): string | undefined {
  if (specifier.startsWith(".")) return join(dirname(file), specifier);

  if (specifier.startsWith("@useombra/core/")) {
    return `registry/core/src/${specifier.slice("@useombra/core/".length)}`;
  }

  if (specifier.startsWith("@/components/ombra/examples/")) {
    return `apps/docs/examples/${specifier.slice("@/components/ombra/examples/".length)}`;
  }

  if (specifier.startsWith("@/components/ombra/")) {
    return `registry/ombra/${specifier.slice("@/components/ombra/".length)}`;
  }

  return undefined;
}

// shadcn places files by type (components/, lib/, hooks/) unless they have a target, and the
// registry files import each other relatively. These checks keep `shadcn add` compiling. A
// target under `@components/` lands where the project's `components` alias points (MAR-591).
test.describe("registry items", () => {
  // A docs example imports the lightbox through the `@/` alias, so it can sit in a folder of its own.
  // Its Next.js routes are pages, which shadcn writes under `app` in a Next.js project only.
  test("every file installs into one folder", () => {
    for (const item of registry.items) {
      const folder = isExample(item) ? "components/ombra/examples" : "components/ombra";

      for (const file of item.files) {
        if (isExample(item) && file.type === "registry:page") {
          expect(file.target, `${item.name}: ${file.path}`).toMatch(/^app\/[^/]+\//);
          continue;
        }

        expect(file.target, `${item.name}: ${file.path}`).toBe(`@${folder}/${basename(file.path)}`);
      }
    }
  });

  // A layout item imports the core item's files, which `shadcn add` installs through its
  // registry dependency on that item's URL. A docs example does the same through the `@/` alias.
  test("every Ombra import is in the same item or an Ombra item it depends on", () => {
    for (const item of registry.items) {
      const dependencies = registry.items.filter((other) =>
        item.registryDependencies?.includes(`https://www.useombra.dev/r/${other.name}.json`),
      );

      const shipped = new Set(
        [item, ...dependencies].flatMap((entry) => entry.files.map((file) => file.path)),
      );

      for (const file of item.files) {
        const source = readFileSync(join(root, file.path), "utf8");

        for (const [, specifier] of source.matchAll(/from "([^"]+)"/g)) {
          const resolved = importedPath(file.path, specifier!);

          // The core comes from npm, which the test below covers.
          if (resolved === undefined || specifier!.startsWith("@useombra/core/")) continue;

          const found = [`${resolved}.ts`, `${resolved}.tsx`].some((path) => shipped.has(path));

          expect(found, `${item.name}: ${file.path} imports ${specifier}`).toBe(true);
        }
      }
    }
  });

  // MAR-298: the range is one for every item, so a project gets one copy of the core, and an item
  // that lists the core only through another item would break if that one stopped needing it.
  test("the items that import the core, and only those, depend on its npm package", () => {
    const range = coreDependency();

    for (const item of registry.items) {
      const imports = item.files.some((file) =>
        readFileSync(join(root, file.path), "utf8").includes('"@useombra/core/'),
      );

      expect(item.dependencies?.includes(range) ?? false, item.name).toBe(imports);

      if (COPIED_CORE_ITEMS.includes(item.name)) continue;

      expect(item.registryDependencies ?? [], item.name).not.toContain(
        "https://www.useombra.dev/r/ombra-core.json",
      );
    }
  });

  test("the copied core comes from the newest release in the range", () => {
    const versions = [
      "0.0.0",
      "0.1.0",
      "0.1.9",
      "0.1.10",
      "0.2.0",
      "0.1.11-beta.1",
      "1.0.0",
      "1.4.2",
    ];

    expect(newestInRange(versions, "^0.1.0")).toBe("0.1.10");
    expect(newestInRange(versions, "^0.1.10")).toBe("0.1.10");
    expect(newestInRange(versions, "^0.2.0")).toBe("0.2.0");
    expect(newestInRange(versions, "^1.0.0")).toBe("1.4.2");
    expect(newestInRange(versions, "^0.3.0")).toBeUndefined();
    expect(() => newestInRange(versions, "0.1.0")).toThrow("caret");
  });

  // The core has no framework, so a Vue or Svelte layer can run on it (MAR-297). It ships whole:
  // a module left out of the registry would be missing from a consumer's copy.
  test("the core imports only itself, and every module ships", () => {
    const shipped = new Set(registry.items.flatMap((item) => item.files.map((file) => file.path)));

    for (const name of readdirSync(join(root, "registry/core/src"))) {
      const path = `registry/core/src/${name}`;
      const source = readFileSync(join(root, path), "utf8");

      expect(name).toMatch(/\.ts$/);
      expect(shipped.has(path), path).toBe(true);
      // Vite warns when a bundled module starts with a framework directive (MAR-783).
      expect(source, path).not.toMatch(/^\s*["']use (?:client|server)["']/);

      for (const specifier of importedSpecifiers(source)) {
        expect(specifier, path).toMatch(/^\.\/[\w-]+$/);
      }
    }

    // SAFETY: the core's package.json is ours, and dependencies map names to versions.
    const manifest = JSON.parse(readFileSync(join(root, "registry/core/package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };

    expect(manifest.dependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
  });

  // MAR-298: a module outside `exports` is private, so the list is the package's public surface.
  test("the core package exports every module the layers import, from source here and built on npm", () => {
    const imported = [
      "registry/ombra",
      "registry/svelte/src",
      "registry/vue/src",
      "registry/solid/src",
      "registry/web/src",
      "apps/docs/app/spike",
    ]
      .flatMap((folder) =>
        readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
          .filter((name) => /\.(tsx?|svelte|vue)$/.test(name))
          .map((name) => readFileSync(join(root, folder, name), "utf8")),
      )
      .flatMap((source) => [...source.matchAll(/"@useombra\/core\/([\w-]+)"/g)])
      .map(([, name]) => name);

    // SAFETY: the core's package.json is ours; the assertions below cover both fields.
    const manifest = JSON.parse(readFileSync(join(root, "registry/core/package.json"), "utf8")) as {
      exports: Record<string, string>;
      publishConfig: { exports: Record<string, string> };
    };

    // Copied layers can still import a module this repo's layers no longer do, so more is fine.
    const names = Object.keys(manifest.exports).map((subpath) => subpath.slice("./".length));

    const exportsTo = (target: (name: string) => string) =>
      Object.fromEntries(names.map((name) => [`./${name}`, target(name)]));

    expect(names).toEqual(expect.arrayContaining(imported));
    expect(manifest.exports).toEqual(exportsTo((name) => `./src/${name}.ts`));
    expect(manifest.publishConfig.exports).toEqual(exportsTo((name) => `./dist/${name}.js`));
  });

  // MAR-299: the vanilla page stands in for a layer in any framework, so it may use the core, UI
  // SDK's core and plain files, and nothing that brings a framework along.
  test("the vanilla page imports no framework", () => {
    const seen = new Set<string>();
    const queue = ["apps/docs/app/spike/vanilla/page.tsx"];
    const packages = new Set<string>();

    for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
      if (seen.has(path)) continue;

      seen.add(path);

      for (const specifier of importedSpecifiers(readFileSync(join(root, path), "utf8"))) {
        const resolved = importedPath(path, specifier);

        if (resolved === undefined) {
          packages.add(specifier);
          continue;
        }

        const file = [`${resolved}.ts`, `${resolved}.tsx`].find((name) =>
          existsSync(join(root, name)),
        );

        expect(file, `${path} imports ${specifier}`).toBeDefined();

        if (file) queue.push(file);
      }
    }

    expect([...packages].sort()).toEqual(["@ui-sdk/core/dialog", "@ui-sdk/core/renderer"]);
    // A React layer file can use React through JSX alone, with no import to catch, so allow only this one.
    expect([...seen].filter((path) => path.startsWith("registry/ombra/")).sort()).toEqual([
      "registry/ombra/gallery-layout.ts",
      "registry/ombra/register-pull-property.ts",
    ]);
    expect(seen.has("registry/core/src/viewer.ts")).toBe(true);
  });

  // Two items shipping one file would make `shadcn add` of the second offer to overwrite the
  // first's copy. A file another item needs stays in its owner, which the other depends on.
  test("every file belongs to one item", () => {
    const owners = new Map<string, string>();

    for (const item of registry.items) {
      for (const file of item.files) {
        expect(owners.get(file.path), `${item.name}: ${file.path}`).toBeUndefined();
        owners.set(file.path, item.name);
      }
    }
  });

  // The docs examples draw their icons with lucide-react, one renders Next.js Image, and the
  // virtualized feed renders its rows with TanStack Virtual.
  test("npm dependencies stay Base UI, the core and cn", () => {
    const layer = ["@base-ui/react", coreDependency(), "cn"];

    for (const item of registry.items) {
      const allowed = isExample(item)
        ? [...layer, "lucide-react", "next", "@tanstack/react-virtual"]
        : layer;

      for (const dependency of item.dependencies ?? []) {
        expect(allowed, item.name).toContain(dependency);
      }
    }
  });

  // A value is a documented part from the file it names. A type is one the API reference uses.
  test("the docs examples import only public parts", () => {
    const parts = listApiParts();
    const surface = JSON.stringify(parts);

    for (const item of registry.items.filter(isExample)) {
      for (const file of item.files) {
        const source = readFileSync(join(root, file.path), "utf8");

        const imports = [
          ...source.matchAll(
            /^import (type )?\{([^}]+)\}\s+from\s+"@\/components\/ombra\/([^"]+)";/gm,
          ),
        ];

        // Default and namespace imports would get past the name checks below.
        expect(imports.length, `${item.name}: ${file.path}`).toBe(
          source.match(/from\s+"@\/components\/ombra\//g)?.length ?? 0,
        );

        for (const [, type, names, module] of imports) {
          // A route file imports its own example, which the import check above covers.
          if (module!.startsWith("examples/")) continue;

          for (const name of names!.split(",").map((entry) => entry.trim())) {
            if (name === "") continue;

            const where = `${item.name}: ${name} from ${module}`;

            if (type) {
              expect(new RegExp(`\\b${name}\\b`).test(surface), where).toBe(true);
              continue;
            }

            const part = parts.find((entry) => entry.name === name);

            expect(part?.file.replace(/\.tsx?$/, ""), where).toBe(module);
          }
        }
      }
    }
  });

  test("every item has a title, description and docs", () => {
    for (const item of registry.items) {
      expect(item.title, item.name).toBeTruthy();
      expect(item.description, item.name).toBeTruthy();
      expect(item.docs, item.name).toBeTruthy();

      for (const sentence of constraints) {
        expect(item.docs, `${item.name}: ${sentence}`).toContain(sentence);
      }
    }
  });

  // A release bumps the root package.json version and runs `pnpm registry:stamp` (MAR-89).
  test("every library file ends with its item and the current Ombra version", () => {
    const version = ombraVersion();

    for (const { item, file } of stampedFiles()) {
      expect(lastLine(readFileSync(join(root, file), "utf8")), file).toBe(
        versionLine(item, version),
      );
    }

    // The changelog's newest release is the one the files name, and the upgrade guide shows it.
    expect(releases[0]?.version).toBe(version);
    expect(versionLineExample).toBe(versionLine("ombra", version));
  });

  test("the core item ships the docs app's pull styles", () => {
    const globals = readFileSync(join(root, "apps/docs/app/globals.css"), "utf8").replace(
      /\s+/g,
      " ",
    );

    // Every "property": "value" pair at any depth of the css object is one declaration.
    const declarations = [
      ...JSON.stringify(core?.css ?? {}).matchAll(/"([^"]+)":("(?:[^"\\]|\\.)*")/g),
    ].map(([, property, value]) => `${property}: ${JSON.parse(value!)};`);

    expect(declarations.length).toBeGreaterThan(0);

    for (const declaration of declarations) {
      expect(globals, declaration).toContain(declaration);
    }
  });

  // The view transition CSS lives in registry.json, not beside the constants that name it.
  test("the core item's morph CSS uses the morph's names and easing", () => {
    const css = JSON.stringify(core?.css ?? {});

    expect(css).toContain(`::view-transition-group(${VIEW_TRANSITION_NAME})`);
    expect(css).toContain(`:root[${MORPHING_ATTRIBUTE}] *`);
    expect(css).toContain(`var(--ombra-vt-easing, ${MORPH_EASING})`);
  });

  // `pnpm typecheck` checks the tables against the types; these names are plain strings.
  test("the API reference names what the registry source exports and sets", () => {
    const sources = registry.items
      .flatMap((item) => item.files.map((file) => readFileSync(join(root, file.path), "utf8")))
      .join("\n");

    for (const part of listApiParts()) {
      const item = registry.items.find((entry) => entry.name === part.item);
      const path = item?.files.find((file) => basename(file.path) === part.file)?.path;

      expect(path, part.name).toBeDefined();
      expect(readFileSync(join(root, path!), "utf8"), part.name).toMatch(
        new RegExp(`export function ${part.name}\\b`),
      );

      if (part.slot) expect(sources, `${part.name}: ${part.slot}`).toContain(`"${part.slot}"`);

      for (const hook of [...(part.dataAttributes ?? []), ...(part.cssVariables ?? [])]) {
        expect(sources, `${part.name}: ${hook.name}`).toContain(hook.name);
      }

      // `pnpm typecheck` only checks that a default fits the type, so find the value itself.
      for (const table of part.tables) {
        for (const entry of table.entries) {
          if (entry.default === undefined) continue;

          expect(sources, `${part.name}: ${entry.name} = ${entry.default}`).toContain(
            `${entry.name} = ${entry.default},`,
          );
        }
      }
    }
  });
});

// The installation guide and each example's Install section tell a reader what `shadcn add`
// writes. They are generated from registry.json, so check them against what `shadcn build`
// actually publishes.
test.describe("install docs", () => {
  test.setTimeout(60_000);

  test("every page's agent prompts are plain text and in its Markdown", () => {
    const examples = exampleNames().map((name) => {
      const guide = exampleGuide(name);

      if (!guide) throw new Error(`No guide for ${name}`);

      return { name, guide };
    });

    for (const guide of [
      quickStart,
      installation,
      upgrading,
      webComponents,
      ...examples.map((e) => e.guide),
    ]) {
      // Only the prompts: the Markdown of an example's files reads them from the docs app's folder.
      const sections = guide.sections.map((section) => ({
        ...section,
        blocks: section.blocks.filter((block) => block.kind === "prompt"),
      }));

      const prompts = sections.flatMap((section) => section.blocks.map((block) => block.prompt));
      const markdown = guideMarkdown({ ...guide, sections });

      expect(prompts.length, guide.slug).toBeGreaterThan(0);

      for (const { text } of prompts.flatMap((prompt) => prompt.variants)) {
        expect(markdown).toContain(`\`\`\`text\n${text}\n\`\`\``);
        // Markdown would reach the agent's chat as typed.
        expect(text, guide.slug).not.toMatch(/\]\(|```|\*\*|undefined/);
        expect(text, guide.slug).not.toMatch(/claude|codex|cursor|copilot|gemini/i);
      }

      if (guide === installation) expect(prompts).toEqual([setupPrompt]);

      if (guide === webComponents) {
        expect(prompts).toEqual([htmlSetupPrompt, htmlExamplePrompt]);
      }

      const example = examples.find((entry) => entry.guide === guide);
      const item = registry.items.find((entry) => entry.name === `ombra-example-${example?.name}`);

      if (!example) continue;

      expect(markdown, guide.slug).toContain(
        `pnpm dlx shadcn add https://www.useombra.dev/r/ombra-example-${example.name}.json`,
      );
      expect(markdown, guide.slug).toContain(`Constraints:\n${item?.docs}`);
    }
  });

  test("the HTML prompts cover npm, the CDN, both stylesheets and the Markdown guide", () => {
    const setup = setupPrompt.variants.find((variant) => variant.framework === "HTML")?.text ?? "";

    const example =
      examplePrompt.variants.find((variant) => variant.framework === "HTML")?.text ?? "";

    expect(setup).toBe(htmlSetupPrompt.variants[0]?.text);
    expect(example).toBe(htmlExamplePrompt.variants[0]?.text);

    for (const text of [setup, example]) {
      expect(text).toContain("https://www.useombra.dev/docs/web-components.md");
    }

    expect(setup).toContain("npm install @useombra/web");
    expect(setup).toContain("cdn.jsdelivr.net/npm/@useombra/web@0.1/dist/cdn/ombra.js");
    expect(setup).toContain("@useombra/web/tailwind.css");
    expect(setup).toContain("@useombra/web/ombra.css");
  });

  // The prompt tells an agent that any other Ombra file is an old copy of the core to delete.
  test("the upgrade prompt names every file of the React layer, and none of the core's", () => {
    const text = upgradePrompt.variants[0]?.text ?? "";
    const listed = /now only these: (.*?)\. Any other/.exec(text)?.[1]?.split(", ");

    const layer = registry.items
      .filter((item) => !isExample(item) && !COPIED_CORE_ITEMS.includes(item.name))
      .flatMap((item) => item.files.map((file) => basename(file.path)));

    expect(listed?.toSorted()).toEqual(layer.toSorted());
  });

  test("every install step matches the built registry JSON", () => {
    const out = mkdtempSync(join(tmpdir(), "ombra-built-registry-"));

    try {
      // The docs list this checkout's files; the site's build takes the core's from its release.
      buildRegistry(out, "checkout");

      // `shadcn search @ombra` and `shadcn list @ombra` read the index next to the items.
      // SAFETY: `shadcn build` writes the index with the item schema's fields.
      const index = JSON.parse(readFileSync(join(out, "registry.json"), "utf8")) as {
        items: RegistryItem[];
      };

      expect(
        index.items.map(({ name, title, description }) => ({ name, title, description })),
      ).toEqual(
        registry.items.map(({ name, title, description }) => ({ name, title, description })),
      );

      for (const { name } of registry.items) {
        // SAFETY: `shadcn build` writes one item per file with these fields of the item schema.
        const built = JSON.parse(readFileSync(join(out, `${name}.json`), "utf8")) as RegistryItem;

        for (const file of built.files) {
          expect(file.content, `${name}: ${file.path}`).toBeTruthy();

          // A copied core file names the core's version, which is not a registry release.
          if (COPIED_CORE_ITEMS.includes(name)) {
            expect(lastLine(file.content!), file.path).toMatch(
              new RegExp(`^// From @useombra/core \\d+\\.\\d+\\.\\d+, item @ombra/${name}\\.`),
            );
          }
        }

        // `@components/` lands under the project's components alias; the docs name that folder
        // `components`, as in a default project.
        const targets = built.files.map((file) =>
          (file.target ?? "").replace(/^@components\//, "components/"),
        );

        const dependencies = quoted(built.dependencies);

        if (isExample(built)) {
          // The photos are data the examples install with them; they have no page of their own.
          if (name === "ombra-example-photos") continue;

          const guide = exampleGuide(name.slice("ombra-example-".length));
          const install = guide?.sections.find((section) => section.id === "install");
          const text = install?.blocks.find((block) => block.kind === "text")?.text;
          const directory = dirname(targets[0] ?? "");
          const items = quoted(built.registryDependencies?.map((url) => basename(url, ".json")));

          const installs = [
            `the ${listed(items)} item${items.length > 1 ? "s" : ""}`,
            ...dependencies,
          ];

          expect(install?.blocks, name).toContainEqual({ kind: "install", item: name });
          expect(text, name).toBe(
            `Add the example to your project. The command copies its source into \`${directory}\` and installs ${listed(installs)} with it. Its media are files on this site, so swap them for your own.`,
          );

          continue;
        }

        const section = installation.sections.find((entry) => entry.id === name);
        const adds = section?.blocks.find((block) => block.kind === "list")?.items ?? [];
        const tree = section?.blocks.find((block) => block.kind === "tree")?.text;
        const directory = dirname(targets[0] ?? "");
        const files = targets.map((target) => target.slice(directory.length + 1));
        const shared = adds.find((line) => line.startsWith("shadcn's"));
        const ombraItems = adds.find((line) => /^The `ombra[\w-]*`/.test(line));
        const dependsOn = (built.registryDependencies ?? []).map((url) => basename(url, ".json"));

        expect(section?.blocks, name).toContainEqual({ kind: "install", item: name });
        expect(new Set(targets.map((target) => dirname(target))), name).toEqual(
          new Set([directory]),
        );
        expect(tree, name).toBe(
          [
            `${directory}/`,
            ...files.map((file, i) => `${i === files.length - 1 ? "└──" : "├──"} ${file}`),
          ].join("\n"),
        );
        expect(adds[0], name).toBe(
          `${files.length} ${files.length === 1 ? "file" : "files"} in \`${directory}\`.`,
        );
        expect(
          adds.find((line) => line.startsWith("The npm package")),
          name,
        ).toBe(
          dependencies.length > 0
            ? `The npm package${dependencies.length > 1 ? "s" : ""} ${listed(dependencies)}.`
            : undefined,
        );
        expect(shared === undefined, name).toBe(!dependsOn.includes("utils"));
        expect(
          adds.some((line) => line.includes("global CSS")),
          name,
        ).toBe(built.css !== undefined);

        const ombraDependencies = quoted(dependsOn.filter((item) => item !== "utils"));

        expect(ombraItems, name).toBe(
          ombraDependencies.length > 0
            ? `The ${listed(ombraDependencies)} item${ombraDependencies.length > 1 ? "s" : ""}.`
            : undefined,
        );
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

function quoted(names: readonly string[] | undefined): string[] {
  return (names ?? []).map((name) => `\`${name}\``);
}

/** `a`, `a and b`, `a, b and c`, as the guides list names. */
function listed(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// MAR-746, MAR-776 and MAR-358: shadcn-svelte installs these from `/r/svelte/<item>.json`, shadcn-vue
// from `/r/vue/<item>.json`, and shadcn itself from `/r/solid/<item>.json`. `pnpm test:install` checks that they compile in a project; these checks need
// no network. `dependency` is how an item names another in the source, and `built` in what the CLI
// builds from it.
const layers = [
  {
    layer: "solid",
    dependency: (name: string) => `https://www.useombra.dev/r/solid/${name}.json`,
    built: (name: string) => `https://www.useombra.dev/r/solid/${name}.json`,
    target: (file: string) => `@components/ombra/${file}`,
    framework: ["solid-js", "@solidjs/web"],
  },
  {
    layer: "svelte",
    dependency: (name: string) => `local:${name}`,
    built: (name: string) => `./${name}.json`,
    target: (file: string) => `ombra/${file}`,
    framework: ["svelte"],
  },
  {
    layer: "vue",
    dependency: (name: string) => `https://www.useombra.dev/r/vue/${name}.json`,
    built: (name: string) => `https://www.useombra.dev/r/vue/${name}.json`,
    // shadcn-vue has no target: it copies a file to its path inside the components folder.
    target: () => undefined,
    framework: ["vue"],
  },
] as const;

for (const { layer, dependency, built: builtDependency, target, framework } of layers) {
  test.describe(`${layer} registry items`, () => {
    const { items } = layerRegistry(layer);

    /** An item and every Ombra item it depends on. */
    const withDependencies = (item: (typeof items)[number]) => [
      item,
      ...items.filter((other) => item.registryDependencies.includes(dependency(other.name))),
    ];

    test("every source file ships in one item, into one folder", () => {
      const paths = items.flatMap((item) => item.files.map((file) => file.path));

      const sources = readdirSync(join(root, `registry/${layer}/src`)).map(
        (name) => `registry/${layer}/src/${name}`,
      );

      expect([...paths].sort()).toEqual(
        [
          ...sources,
          "registry/ombra/gallery-layout.ts",
          "registry/ombra/register-pull-property.ts",
        ].sort(),
      );

      for (const file of items.flatMap((item) => item.files)) {
        expect(file.target).toBe(target(basename(file.path)));
      }
    });

    test("every import is in the same item or one it depends on", () => {
      // SAFETY: the layer's package.json is ours, and dependencies map names to versions.
      const manifest = JSON.parse(
        readFileSync(join(root, `registry/${layer}/package.json`), "utf8"),
      ) as { dependencies: Record<string, string> };

      // UI SDK is in beta, so an item pins the exact version this repo tests.
      const uiSdk = ["@ui-sdk/core", `@ui-sdk/${layer}`].map(
        (name) => `${name}@${manifest.dependencies[name]}`,
      );

      const allowed = [...uiSdk, coreDependency(), "cn"];

      for (const item of items) {
        const shipped = withDependencies(item).flatMap((entry) =>
          entry.files.map((file) => file.path),
        );

        const packages = new Set<string>();

        for (const file of item.files) {
          for (const specifier of importedSpecifiers(readFileSync(join(root, file.path), "utf8"))) {
            if (!specifier.startsWith(".")) {
              packages.add(specifier.split("/", specifier.startsWith("@") ? 2 : 1).join("/"));
              continue;
            }

            const resolved = join(dirname(file.path), specifier);

            expect(
              ["", ".ts", ".tsx"].some((extension) => shipped.includes(`${resolved}${extension}`)),
              `${item.name}: ${file.path} imports ${specifier}`,
            ).toBe(true);
          }
        }

        // The project brings the framework itself.
        for (const name of framework) packages.delete(name);

        const declared = item.dependencies.map((entry) => entry.replace(/(?<=.)@.*$/, ""));

        expect(allowed, item.name).toEqual(expect.arrayContaining(item.dependencies));
        expect(declared, item.name).toEqual(expect.arrayContaining([...packages]));
      }
    });

    test("the built items carry the React item's CSS and a version line", () => {
      const out = mkdtempSync(join(tmpdir(), `ombra-${layer}-items-`));

      try {
        buildLayerRegistry(layer, out);

        for (const item of items) {
          // SAFETY: the layer's CLI just wrote this item, in its own schema.
          const built = JSON.parse(readFileSync(join(out, `${item.name}.json`), "utf8")) as {
            css?: object;
            registryDependencies?: string[];
            files: { path: string; target?: string; content: string }[];
          };

          expect(built.css, item.name).toEqual(item.name === "ombra" ? core?.css : undefined);
          expect(built.registryDependencies ?? [], item.name).toEqual(
            items
              .filter((other) => item.registryDependencies.includes(dependency(other.name)))
              .map((other) => builtDependency(other.name)),
          );
          expect(built.files.map((file) => file.target ?? file.path)).toEqual(
            item.files.map(({ path }) => target(basename(path)) ?? `ombra/${basename(path)}`),
          );

          for (const [index, file] of built.files.entries()) {
            expect(lastLine(file.content), file.path).toBe(
              layerVersionLine(layer, item.name, ombraVersion(), item.files[index]!.path),
            );
            expect(file.content, file.path).not.toContain("../");
          }
        }
      } finally {
        rmSync(out, { recursive: true, force: true });
      }
    });
  });
}
