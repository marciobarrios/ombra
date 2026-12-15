import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { expect, test } from "@playwright/test";

import { listApiParts } from "../apps/docs/lib/item-surface.ts";
import { MORPH_EASING, MORPHING_ATTRIBUTE, VIEW_TRANSITION_NAME } from "../registry/ombra/morph.ts";

type RegistryFile = { path: string; type: string; target?: string };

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
  "Dependencies are React, @base-ui/react, and cn. Do not add an animation library.",
];

const root = join(import.meta.dirname, "..");

// SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI;
// these fields are a subset of that schema.
const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8")) as {
  items: RegistryItem[];
};

const core = registry.items.find((item) => item.name === "ombra");

const isExample = (item: RegistryItem) => item.type === "registry:example";

/** Where an import lands in the repo: a relative path, or a registry file by its `@/` alias. */
function importedPath(file: string, specifier: string): string | undefined {
  if (specifier.startsWith(".")) return join(dirname(file), specifier);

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

          if (resolved === undefined) continue;

          const found = [".ts", ".tsx"].some((ext) => shipped.has(resolved + ext));
          expect(found, `${item.name}: ${file.path} imports ${specifier}`).toBe(true);
        }
      }
    }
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

  // The docs examples draw their icons with lucide-react, and one renders Next.js Image.
  test("npm dependencies stay Base UI and cn", () => {
    for (const item of registry.items) {
      const allowed = isExample(item)
        ? ["@base-ui/react", "cn", "lucide-react", "next"]
        : ["@base-ui/react", "cn"];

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
      const path = `registry/ombra/${part.file}`;

      expect(
        item?.files.map((file) => file.path),
        part.name,
      ).toContain(path);
      expect(readFileSync(join(root, path), "utf8"), part.name).toMatch(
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
