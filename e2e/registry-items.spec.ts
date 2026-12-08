import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { expect, test } from "@playwright/test";

import { composite, contrast, resolveColour } from "../apps/docs/lib/contrast.ts";
import { listApiParts } from "../apps/docs/lib/item-surface.ts";

type RegistryFile = { path: string; type: string; target?: string };

/** shadcn's css field: a string leaf is a declaration, an object is a rule or an at-rule block. */
type CssRules = { [selector: string]: string | CssRules };

type RegistryItem = {
  name: string;
  type: string;
  title?: string;
  description?: string;
  docs?: string;
  dependencies?: string[];
  registryDependencies?: string[];
  css?: CssRules;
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
// registry files import each other relatively. These checks keep `shadcn add` compiling.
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

        expect(file.target, `${item.name}: ${file.path}`).toBe(`${folder}/${basename(file.path)}`);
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

      // A theme installs the core item, whose docs carry these; its own docs are about the look.
      if (item.type === "registry:theme") continue;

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

  test.describe("themes", () => {
    const themes = registry.items.filter((item) => item.type === "registry:theme");

    /** Every rule block at any depth, keyed by its selector, with its at-rule if any. */
    function blocks(
      rules: CssRules = {},
      media = "",
    ): { media: string; selector: string; rule: CssRules }[] {
      return Object.entries(rules).flatMap(([key, value]) => {
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- shadcn's css field is a JSON tree: a string leaf is a declaration, an object is a rule block.
        if (typeof value === "string") return [];

        return key.startsWith("@") ? blocks(value, key) : [{ media, selector: key, rule: value }];
      });
    }

    test("there are at least two, each CSS only on top of the core item", () => {
      expect(themes.length).toBeGreaterThanOrEqual(2);

      for (const theme of themes) {
        expect(theme.files, theme.name).toEqual([]);
        expect(theme.dependencies ?? [], theme.name).toEqual([]);
        expect(theme.registryDependencies, theme.name).toEqual([
          "https://www.useombra.dev/r/ombra.json",
        ]);
        expect(theme.css, theme.name).toBeTruthy();
      }
    });

    // A theme selects parts by their data-slot, so a renamed slot would silently drop a rule.
    test("every slot a theme selects is one the registry source sets", () => {
      const sources = core!.files
        .map((file) => readFileSync(join(root, file.path), "utf8"))
        .join("\n");

      for (const theme of themes) {
        for (const [, slot] of JSON.stringify(theme.css).matchAll(/data-slot=\\"([a-z-]+)\\"/g)) {
          expect(sources, `${theme.name}: ${slot}`).toMatch(new RegExp(`slot"?[=:] ?"?${slot}\\b`));
        }
      }
    });

    // The core's own tokens, and the pages a theme is checked on: shadcn's default light and dark
    // tokens, and this site's (apps/docs/app/globals.css). A theme derives its colours from them.
    const coreTokens = {
      "--ombra-surface": "var(--color-background, white)",
      "--ombra-ink": "var(--color-foreground, black)",
    };

    const pages = {
      "shadcn light": {
        "--color-background": "oklch(1 0 0)",
        "--color-foreground": "oklch(0.145 0 0)",
      },
      "shadcn dark": {
        "--color-background": "oklch(0.145 0 0)",
        "--color-foreground": "oklch(0.985 0 0)",
      },
      "docs light": {
        "--color-background": "oklch(0.955 0.012 85)",
        "--color-foreground": "oklch(0.25 0.02 55)",
      },
      "docs dark": {
        "--color-background": "oklch(0.145 0 0)",
        "--color-foreground": "oklch(0.985 0 0)",
      },
    };

    test("text and icons pass WCAG contrast on light and dark pages, and over any photo", () => {
      for (const theme of themes) {
        const tokens = Object.fromEntries(
          Object.entries(blocks(theme.css)[0]?.rule ?? {}).map(([name, value]) => [
            name,
            String(value),
          ]),
        );

        for (const [page, colours] of Object.entries(pages)) {
          const properties = { ...colours, ...coreTokens, ...tokens };
          const read = (name: string) => resolveColour(`var(${name})`, properties);
          const label = `${theme.name} on ${page}`;

          const surface = read("--ombra-surface").rgb;
          const ink = read("--ombra-ink").rgb;

          // Body text: the counter and the caption sit on the backdrop.
          expect(contrast(ink, surface), `${label}: ink`).toBeGreaterThanOrEqual(4.5);
          expect(
            contrast(composite(read("--ombra-theme-muted"), surface), surface),
            `${label}: muted`,
          ).toBeGreaterThanOrEqual(4.5);

          // Icons on a control: 3:1 for graphics, on the surface and over a white or black photo.
          for (const [under, rgb] of [
            ["surface", surface],
            ["white", [1, 1, 1]],
            ["black", [0, 0, 0]],
          ] as const) {
            for (const control of ["--ombra-theme-control", "--ombra-theme-control-hover"]) {
              expect(
                contrast(ink, composite(read(control), rgb)),
                `${label}: ${control} over ${under}`,
              ).toBeGreaterThanOrEqual(3);
            }
          }
        }
      }
    });

    test("forced colours drop blur and reduced motion drops transitions", () => {
      for (const theme of themes) {
        const all = blocks(theme.css);

        const uses = (property: string, media: string) =>
          all.filter((block) => block.media === media && property in block.rule);

        for (const block of uses("backdrop-filter", "")) {
          const reset = uses("backdrop-filter", "@media (forced-colors: active)");

          expect(
            reset.some((entry) => entry.rule["backdrop-filter"] === "none"),
            `${theme.name}: ${block.selector}`,
          ).toBe(true);
        }

        // shadcn merges a theme's forced-colors rules into the core's block, earlier in the file,
        // so a theme leaves the core's Highlight border alone by colouring borders only outside
        // forced colours.
        expect(uses("border-color", ""), theme.name).toEqual([]);

        for (const block of uses("transition", "")) {
          const reset = uses("transition", "@media (prefers-reduced-motion: reduce)");

          expect(
            reset.some(
              (entry) => entry.selector === block.selector && entry.rule.transition === "none",
            ),
            `${theme.name}: ${block.selector}`,
          ).toBe(true);
        }
      }
    });
  });
});
