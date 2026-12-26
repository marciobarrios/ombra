import registry from "../../../registry.json" with { type: "json" };
import solidRegistry from "../../../registry/solid/registry.json" with { type: "json" };
import svelteRegistry from "../../../registry/svelte/registry.json" with { type: "json" };
import vueRegistry from "../../../registry/vue/registry.json" with { type: "json" };

import { DOCS_ORIGIN } from "./origin";

/** The registry entries and the install commands every docs page shows for them. */
export type RegistryItem = (typeof registry.items)[number];

export type ItemName = RegistryItem["name"];

export type InstallCommand = { manager: "pnpm" | "npm" | "yarn" | "bun"; command: string };

/** The lightbox and its helpers. The docs examples install as items too, from their own pages. */
export function registryItems(): readonly RegistryItem[] {
  return registry.items.filter((item) => item.type !== "registry:example");
}

/** The items with a page of their own. The installation guide covers the copied core. */
export function documentedItems(): readonly RegistryItem[] {
  return registryItems().filter((item) => item.name !== "ombra-core");
}

/** The item that installs the docs example at `/docs/examples/<example>`. */
export function exampleItemName(example: string): string {
  return `ombra-example-${example}`;
}

export function registryItem(name: string): RegistryItem | undefined {
  return registry.items.find((item) => item.name === name);
}

function itemUrl(name: string): string {
  return `${DOCS_ORIGIN}/r/${name}.json`;
}

/** The framework layers with a registry of their own. */
export type Layer = "solid" | "svelte" | "vue";

const layerRegistries = {
  solid: solidRegistry,
  svelte: svelteRegistry,
  vue: vueRegistry,
} as const;

/** The CLI that installs a layer's items. Solid's is shadcn's own. */
const layerClis = { solid: "shadcn", svelte: "shadcn-svelte", vue: "shadcn-vue" } as const;

export function layerItems(layer: Layer): readonly { name: string; description: string }[] {
  return layerRegistries[layer].items;
}

export function layerInstallCommands(layer: Layer, name: string): readonly InstallCommand[] {
  const add = `${layerClis[layer]}@latest add ${itemUrl(`${layer}/${name}`)}`;

  return [
    { manager: "pnpm", command: `pnpm dlx ${add}` },
    { manager: "npm", command: `npx ${add}` },
    { manager: "yarn", command: `yarn dlx ${add}` },
    { manager: "bun", command: `bun x ${add}` },
  ];
}

/** The `registries` entry in `components.json` that lets shadcn resolve `@ombra/<item>` (MAR-89). */
export const ombraRegistry = { "@ombra": `${DOCS_ORIGIN}/r/{name}.json` } as const;

/** The same entry for the Solid items. */
export const ombraSolidRegistry = { "@ombra": `${DOCS_ORIGIN}/r/solid/{name}.json` } as const;

/** The same entry for shadcn-vue. shadcn-svelte has no registry names. */
export const ombraVueRegistry = { "@ombra": `${DOCS_ORIGIN}/r/vue/{name}.json` } as const;

/** The command the prompt and the Markdown use. */
export function installCommand(name: string): string {
  return `npx shadcn add ${itemUrl(name)}`;
}

export function installCommands(name: string): readonly InstallCommand[] {
  const url = itemUrl(name);

  return [
    { manager: "pnpm", command: `pnpm dlx shadcn add ${url}` },
    { manager: "npm", command: installCommand(name) },
    { manager: "yarn", command: `yarn dlx shadcn add ${url}` },
    { manager: "bun", command: `bunx --bun shadcn add ${url}` },
  ];
}

/** What `shadcn add` writes for an item: its files, the packages it installs, and its CSS. */
export type ItemContents = {
  /** The directory every file lands in, such as `components/ombra`, under the components alias. */
  directory: string;
  files: readonly string[];
  dependencies: readonly string[];
  registryDependencies: readonly string[];
  css: boolean;
};

export function itemContents(item: RegistryItem): ItemContents {
  // `@components/` is shadcn's prefix for the folder the `components` alias points at.
  const targets = item.files.map((file) => file.target.replace(/^@components\//, "components/"));
  const directory = targets[0]?.slice(0, targets[0].lastIndexOf("/")) ?? "";

  return {
    directory,
    files: targets.map((target) => target.slice(directory.length + 1)),
    dependencies: ("dependencies" in item ? item.dependencies : undefined) ?? [],
    registryDependencies:
      ("registryDependencies" in item ? item.registryDependencies : undefined) ?? [],
    css: "css" in item,
  };
}

/** The items that hold the core's own files, which a project has only if it copies the core. */
const COPIED_CORE = new Set(["ombra-core", "ombra-morph"]);

/** The React layer's files, by name: every library file but the copied core's. */
export const libraryFiles: readonly string[] = registryItems()
  .filter((item) => !COPIED_CORE.has(item.name))
  .flatMap((item) => itemContents(item).files);

/** The core with the range the items declare, such as `@useombra/core@^0.1.0`. */
export const coreDependency =
  registry.items
    .flatMap((item) => itemContents(item).dependencies)
    .find((dependency) => dependency.startsWith("@useombra/core@")) ?? "@useombra/core";
