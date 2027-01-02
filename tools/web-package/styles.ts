import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The two stylesheets of `@useombra/web`, one for each kind of page (DISTRIBUTION.md). Both take the
// global CSS from the `ombra` item in registry.json, so there is one copy to maintain.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

type CssBlock = { readonly [key: string]: string | CssBlock };

function cssText(block: CssBlock): string {
  return Object.entries(block)
    .map(([key, value]) =>
      // SAFETY: a value that is not nested CSS is a declaration's text.
      Object(value) === value ? `${key} {\n${cssText(value as CssBlock)}\n}` : `${key}: ${value};`,
    )
    .join("\n");
}

function ombraItem(): { css: CssBlock; cssVars: { theme: CssBlock } } {
  // SAFETY: `pnpm registry:validate` checks registry.json against shadcn's schema in CI, and the
  // `ombra` item has both fields.
  const registry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8")) as {
    items: { name: string; css: CssBlock; cssVars: { theme: CssBlock } }[];
  };

  const item = registry.items.find(({ name }) => name === "ombra");

  if (!item) throw new Error("registry.json has no `ombra` item.");

  return item;
}

const { css, cssVars } = ombraItem();

// The registry item registers `--ombra-pull-live` from its copied root, because shadcn appends an
// `@property` rule again on every add (MAR-595). A plain page has no such add, so the stylesheet
// still declares the rule: a script that never loads still leaves the pull interpolable.
const GLOBAL = `@property --ombra-pull-live {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

${cssText(css)}`;

/**
 * Where Tailwind finds the classes, and the theme they use. The code builds the digit classes of
 * `gallery-layout.ts`, whose only full spelling is a comment, so they are listed. The colours are
 * `default`, so a project's own win wherever it declares them.
 */
const SOURCES = `@source "./*.js";
@source inline("[--ombra-ratio-{tens,ones,tenths,hundredths,thousandths}:{1..9}]");
@source inline("[--ombra-masonry-{narrow,wide}-top-{thousands,hundreds,tens,ones,tenths,hundredths,thousandths}:{1..9}]");

@theme default {
--color-background: #fff;
--color-foreground: #000;
}

@theme {
${cssText(cssVars.theme)}
}`;

/** For a page with Tailwind: `@import "@useombra/web/tailwind.css"` after Tailwind itself. */
export const TAILWIND_CSS = `/* Ombra's classes, colours and global styles, for a page with Tailwind CSS 4. */
${SOURCES}

${GLOBAL}
`;

/** Every element that carries Ombra's classes: the parts, and what is inside them. */
const PARTS = `[data-slot^="ombra-"], [data-slot^="ombra-"] *, ombra-root, ombra-album, ombra-trigger`;

/**
 * The class a compiled utility is for. It comes first, whatever follows it, or last when the rule
 * depends on an ancestor: `:is(:where(.group):hover .name)`, `:where([data-…]) .name`.
 */
const UTILITY = /^( *(?::(?:is|where)\(.* )?\.(?:\\.|[\w-])+)(?=.*[{,]$)/gm;

/**
 * What the classes expect of Tailwind's reset, for Ombra's elements alone. The buttons' rule is as
 * strong as a class, so a page's own `button { … }` does not reach them, and the classes after it
 * still win.
 */
const RESET = `:where(${PARTS}), :where(${PARTS})::before, :where(${PARTS})::after {
box-sizing: border-box;
}

[data-slot^="ombra-"]:where(button) {
margin: 0;
padding: 0;
border: 0 solid;
border-radius: 0;
background: transparent;
color: inherit;
font: inherit;
letter-spacing: inherit;
-webkit-tap-highlight-color: transparent;
}

:where([data-slot^="ombra-"]) :where(img, svg, video) {
display: block;
}

:where([data-slot^="ombra-"]) :where(img, video) {
max-width: 100%;
height: auto;
}`;

/** Compiles CSS for the classes its `@source`s hold, as Tailwind's own plugins do. */
export async function compileTailwind(source: string, base: string): Promise<string> {
  const compiler = await compile(source, { base, onDependency: () => {} });

  return compiler.build(new Scanner({ sources: compiler.sources }).scan());
}

/**
 * For a page without Tailwind. The classes are outside any cascade layer, or a page's plain
 * `img { … }` would beat them, and they only apply to Ombra's own elements: a page can have a
 * `.grid` or a `.hidden` that means something else.
 */
export async function plainStylesheet(dist: string): Promise<string> {
  const compiled = await compileTailwind(
    `@import "tailwindcss/theme.css" layer(theme);
${SOURCES}

${RESET}

@tailwind utilities;

${GLOBAL}`,
    dist,
  );

  const scoped = compiled.replace(UTILITY, `$1:where(${PARTS})`);

  return `/*! Ombra's styles, for a page without Tailwind CSS. Link them before your own. */\n${optimize(scoped, { minify: true }).code}`;
}
