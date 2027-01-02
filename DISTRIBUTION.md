# How Ombra is distributed

Decision record for MAR-295, approved on 22 December 2026. It says what ships on npm, what ships on a registry, and which dependencies are allowed. MAR-298 carries it out.

**Today:** the core is on npm, and the React items depend on it. The React viewer still uses Base UI. The sections below describe the target, and [Order of work](#order-of-work) lists what is left.

## Decision

1. **The behaviour core ships on npm** as `@useombra/core`, versioned with semver. It imports no framework and has no dependencies.
2. **Each framework gets a thin layer on a registry**, copied into the project and edited there. React stays on the shadcn registry.
3. **The core can also be copied.** The same files stay available as the `ombra-core` registry item, for anyone who would rather own every line.

The reason is who edits what. Nobody wants to edit gesture arbitration, wheel momentum or the morph engines, but while that code is copied, a bug fix only reaches people who reinstall and merge their edits, and it would ship once per framework. People do edit recipes, chrome, captions and classes, which is what a registry is good at.

## What goes where

| Part                                                                                                          | Lives in                           | Ships as                 |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------ |
| Gallery state, geometry, gesture arbitration, morph engines, and the viewer, track, pull and zoom controllers | `registry/core/src`, every file    | `@useombra/core`         |
| React parts, recipes (gallery, album, bento, mosaic) and hooks (`use-zoom`, `use-pull`, `use-reduced-motion`) | `registry/ombra`, every file       | shadcn registry items    |
| Svelte parts and recipes                                                                                      | `registry/svelte/src`, every file  | shadcn-svelte items      |
| Vue parts and recipes                                                                                         | `registry/vue/src`, every file     | shadcn-vue items         |
| Solid parts and recipes                                                                                       | `registry/solid/src`, every file   | shadcn registry items    |
| Web Components parts and recipes                                                                              | `registry/web/src`, every file     | `@useombra/web`          |
| `gallery-layout.ts`                                                                                           | `registry/ombra`                   | the `ombra-gallery` item |
| Global CSS the viewer needs                                                                                   | the `css` field in `registry.json` | the `ombra` item         |

The test for a new file: if it needs a framework, a Tailwind class or markup, it belongs to a layer. Everything else belongs to the core. `gallery-layout.ts` imports no framework but stays in the layer, because it spells out Tailwind classes that Tailwind must find in the project's own source.

Other frameworks follow the same split. A layer uses its framework's shadcn-style registry where the format fits, and an npm package under `@useombra` where it doesn't. Each variant's issue records its choice.

**Svelte (MAR-746): a shadcn-svelte registry.** Its CLI installs plain JSON items like shadcn's, with npm dependencies, files in a folder of their own, dependencies between items and global CSS, so the format fits and no npm package is needed. The items are in `registry/svelte/registry.json` and build to `/r/svelte/<item>.json`. They take their global CSS from the React `ombra` item, so there is one copy to maintain. Two things differ from shadcn: there are no registry names, so people install by URL, and no `--diff`. npm also saves the exact UI SDK version an item asks for with a caret, so the docs tell people to pin it.

**Vue (MAR-776): a shadcn-vue registry.** It fits for the same reasons, and it has registry names. The items are in `registry/vue/registry.json`, build to `/r/vue/<item>.json` and take their global CSS from the React `ombra` item too. A shadcn-vue target is a path from the project's root, which would put the files outside a Nuxt project's `app/components`, so the items have none: without a target, the CLI copies `ombra/<file>` into the folder of the `components` alias. It has no `--diff` yet, and npm saves UI SDK's version with a caret here as well.

**Solid (MAR-358): a shadcn registry, installed with shadcn's own CLI.** Solid's one port of that CLI for Solid 2, `solidui-cli` 1.0, installs only from its own catalogue. shadcn's CLI works in a Solid project as it is: it copies `.tsx` files, adds npm dependencies and writes global CSS without asking which framework they are for. The items are in `registry/solid/registry.json`, build to `/r/solid/<item>.json` and take their global CSS from the React `ombra` item. Three things differ from the React items:

- `shadcn init` sets up a React project, so the docs give a `components.json` to write by hand instead.
- `solidui-cli` has a `components.json` of its own, and each CLI rejects the other's file. A project with both swaps one in while it adds an item.
- The sources start with `/** @jsxImportSource @solidjs/web */` for this repo's build, and `shadcn add` drops that line. A Solid project's own `tsconfig.json` sets the same.

The layer needs Solid 2, because UI SDK's adapter does, so SolidStart 2, which runs on Solid 1, cannot use it. Server rendering works on the start mode of `@solidjs/vite-plugin`.

**Web Components (MAR-359): an npm package, `@useombra/web`.** No registry format exists for custom elements, and a plain page has no source folder to copy into. The recipes ship in it as elements too: `<ombra-gallery>`, `<ombra-bento>`, `<ombra-mosaic>` and `<ombra-album>`. People who want other markup compose the parts in their own HTML instead of editing a copy.

Tailwind does not look inside `node_modules`, so the package brings the classes in one of two ways. `tools/web-package/styles.ts` writes both, with the global CSS of the `ombra` item in `registry.json`:

- **A page with Tailwind** adds `@import "@useombra/web/tailwind.css"`. That file points Tailwind at the package's code with `@source`, so the page's own theme applies and each class exists once. It also lists the digit classes of `gallery-layout.ts` with `@source inline(…)`, because the code builds those and their only full spelling is a comment. It carries the global CSS and the `foreground` and `background` colours the recipes name, as Tailwind `default` values, so a project's own win.
- **A page without Tailwind** links `ombra.css`, built from the same classes. Three things differ from Tailwind's own output. It resets Ombra's elements alone, such as a button's border. Its classes sit outside any cascade layer, or a page's plain `img { … }` would beat them. And they apply only to Ombra's elements, since a page can have a `.grid` or a `.hidden` of its own that means something else.

The CDN build, `dist/cdn/ombra.js`, is one file with the core, UI SDK and `cn` inside, and their licences next to it. It loads the zoom and pull engines up front instead of on first use: a CDN resolves a range such as `@0.1` for each file on its own, so an engine fetched later could come from another version.

## Package name

`@useombra/core`. The npm scope matches the site, useombra.dev, and leaves room for packages such as `@useombra/web`.

The working name was `@ombra/core`, but npm already has an `@ombra` scope that isn't known to be ours, and the unscoped `ombra` package belongs to someone else. The shadcn namespace `@ombra/<item>` is unrelated to npm and stays.

## What the package contains

- ES modules and type declarations, one file per module and not bundled, so an `import()` of the zoom and pull engines still loads them on first use.
- Relative imports in the built files carry the `.js` extension, because servers that leave packages unbundled load them with Node's own ESM loader.
- One subpath per module that a layer imports, such as `@useombra/core/viewer`. The `exports` map lists them one by one; a module that is not listed is private. There is no root export. In `registry/core/package.json`, `exports` points at the source for this repo, and `publishConfig.exports` at the built files; the `unit` project keeps the two lists the same.
- The same compatibility floor as registry code: TypeScript 5, 6 and 7, no `@types/node`, no library API newer than ES2022.

## Versioning

The core and the registry have separate versions.

- **The core** has its own semver version in `registry/core/package.json`. A core fix does not restamp the copied files.
- **The registry** release stays the root `package.json` version, written as the last line of each copied file. The copied core files name the core's version there instead.

- **The elements** have their own semver version in `registry/web/package.json`. A core release always releases them too, because the CDN build holds a copy of the core (`updateInternalDependents` in `.changeset/config.json`). That release is a patch, so a core break that also changes how the elements behave needs a minor changeset for `@useombra/web` too.

A core change is breaking when a layer already copied into a project would stop compiling or behave wrongly with it. That covers more than exported names and types:

- the contract each controller sets in its doc comments: the callbacks it calls, and when the layer must call its methods;
- the `data-slot` names, data attributes and CSS variables the core reads or writes, and any CSS a layer must add;
- the lowest browser and TypeScript versions supported.

Before 1.0, a breaking change raises the minor version and everything else raises the patch, so `^0.2.0` takes fixes and never a break.

## Release process

1. A pull request that changes the core or the elements adds a [Changesets](https://github.com/changesets/changesets) entry, which holds the version bump and the changelog line.
2. Changesets keeps a version pull request open, as a draft. Mark it ready for review to start its checks: GitHub starts none for a pull request that a workflow opened. Merging it is the decision to release.
3. A GitHub Actions job packs both packages with pnpm and publishes the tarball of each new version with the npm CLI, the core first, through npm [trusted publishing](https://docs.npmjs.com/trusted-publishers). That needs no stored npm token and adds provenance by itself. Before publishing, the same commit runs the full install matrix and the Playwright suite on all four browser projects (`.github/workflows/full.yml`). It then tags the commit `@useombra/core@<version>` or `@useombra/web@<version>`, with the changelog entry as a GitHub release. Pull requests that touch a package run the same checks and an `npm publish --dry-run`.

The jobs are in `.github/workflows/release.yml`. `pnpm core:check` packs the core and checks the tarball: every module typechecks with TypeScript 5, 6 and 7 and loads in Node. `pnpm web:check` does the same for the elements, and checks that the CDN file imports nothing and that both stylesheets hold the classes. `pnpm test:install html astro` opens pages on the packed tarball in Chromium and WebKit: plain HTML on the CDN file and `ombra.css`, and an Astro project with and without Tailwind.

Registry releases keep the process in the [README](README.md#releases).

**The core goes first.** Every merge to `main` deploys the registry, so an item must never need a core version that npm doesn't have yet. A change that needs both lands as two pull requests: the core change and its release, then the layer change with the raised range. CI runs the install check against the published version in the range, and also against a tarball of the same commit (`pnpm test:install items --core checkout`). Pull requests and `main` run that check on the primary install targets; the full matrix runs every night and again before an npm release. For the same reason, the copied core files (`ombra-core` and `ombra-morph`) are the TypeScript source of the newest published core in the range, taken from its release tag rather than from `main`, so they always match the layer next to them. `tools/registry/build.ts` does that on every build, so a new core release reaches the copies with the next deploy. Their last line names the core's version, not a registry release.

## How registry items declare the core

An item that imports the core lists it in `dependencies` with a caret range, and no longer names `ombra-core` in `registryDependencies`:

```json
"dependencies": ["@base-ui/react", "@useombra/core@^0.1.0", "cn"]
```

- `shadcn add` keeps the range in the project's `package.json`. Adding an item with a higher range raises it. (Checked with shadcn 4.23.0 and npm.)
- Core fixes then arrive with a normal package update.
- Every item that imports the core uses the same range, so a project gets one copy. The core keeps some state per module, such as the step down to a cheaper morph on slow devices, and two copies would not share it.
- The range goes up only when the layer needs something newer. When it crosses a breaking core version, every installed Ombra item that uses the core has to be updated together; the changelog says so.

## Copy-only option

`ombra-core` stays a `registry:lib` item and still brings `ombra-morph`, which owns four of the core's files. Both keep their targets in `components/ombra`, next to the React parts. To switch a project over:

1. Add `ombra-core`.
2. In `components/ombra`, replace `@useombra/core/` with `./` in the imports.
3. Uninstall `@useombra/core`.

The cost is that fixes no longer arrive by themselves: they come from adding the item again and merging. Adding another Ombra item, or the same one again, brings the package and its imports back, so steps 2 and 3 have to be repeated. A second set of React items with relative imports would avoid that, but it doubles what we build, test and document for a choice few people make.

## Dependencies

| Where                | Allowed                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Core                 | nothing                                                                                                                                   |
| A framework layer    | the framework, `@useombra/core`, UI SDK (`@ui-sdk/core` and that framework's adapter, pinned to an exact version while in beta), and `cn` |
| React, until MAR-296 | `@base-ui/react` in place of UI SDK                                                                                                       |
| Examples             | also what the example demonstrates, such as `lucide-react` or `next`                                                                      |

Still not allowed in the core or a layer: animation, gesture, carousel or state libraries, icon packages, a second dialog library, and utility packages for something a few lines can do. Anything outside the table needs a change to this record first.

## Bundle budget

`pnpm budget` already measures the core and each layer apart, from the source in this repo, minified and gzipped:

| Number                       | What it covers                                                              | Check                                     |
| ---------------------------- | --------------------------------------------------------------------------- | ----------------------------------------- |
| Core alone                   | every export of every core module the recipes load, first-use code included | exact size                                |
| React layer alone            | the gallery and album recipes, with the core left external                  | exact size                                |
| Svelte layer alone           | the gallery and album recipes, with the core left external                  | exact size                                |
| Vue layer alone              | the gallery and album recipes, with the core left external                  | exact size                                |
| Solid layer alone            | the gallery and album recipes, with the core left external                  | exact size                                |
| Web Components layer alone   | every element, bento and mosaic included, with the core left external       | exact size                                |
| Web Components CDN build     | `cdn/ombra.js`, with everything it needs, and `ombra.css`                   | exact size of each                        |
| Core + React layer, up front | the recipes and everything they import statically                           | exact size, and the ceiling (35 KB today) |
| Core + React layer, total    | the same, plus the zoom and pull code behind `import()`                     | exact size                                |

The split changes none of this. The ceiling stays on core + React up front, because that is what a visitor downloads, whichever way the core was installed. The framework, the dialog library and `cn` stay outside every number. Each new framework layer adds its own "layer alone" line and leaves the core's line unchanged. Current sizes are in [PERFORMANCE.md](PERFORMANCE.md#size).

## Order of work

1. **MAR-298, done:** the workspace package is renamed, and has its build and release job.
2. **First release, by hand once, done** (`0.1.0`, 23 December 2026)**:**
   1. Create the npm organisation `useombra`. Run `pnpm core:check release`, then `npm publish ./release/useombra-core-0.0.0.tgz --access public`, which reserves the name with a placeholder.
   2. In the GitHub repository's settings, under Actions > General, turn on "Allow GitHub Actions to create and approve pull requests". Until it is on, the `version` job of the Release workflow fails on `main`; re-run that job to open the version pull request.
   3. On the day of the release, add a trusted publisher to the package on npmjs.com: GitHub Actions, `marciobarrios/ombra`, workflow `release.yml`, environment `npm`, with `npm publish` allowed. First, in the GitHub repository's settings, create the environment `npm` and limit it to the `main` branch, so a copy of the workflow on another branch can't publish. npm drops a new configuration that has not published within two days.
   4. Mark the version pull request ready for review and merge it.
3. **MAR-298, done:** the React items depend on the published core, the copied core files come from its release tag, and the install check covers both install modes.
4. **MAR-746, done:** the Svelte layer ships as shadcn-svelte items on the published core.
5. **MAR-776, done:** the Vue layer ships as shadcn-vue items on the published core.
6. **MAR-359, first release of `@useombra/web`, by hand once:**
   1. Run `pnpm web:check release`, then `npm publish ./release/useombra-web-0.0.0.tgz --access public`, which reserves the name with a placeholder.
   2. On the day of the release, add a trusted publisher to the package on npmjs.com, with the same values as the core's: GitHub Actions, `marciobarrios/ombra`, workflow `release.yml`, environment `npm`, with `npm publish` allowed.
   3. Mark the version pull request ready for review and merge it. Without the first two steps the core still releases, but the job that publishes the elements fails until they are done.
7. **MAR-358, done:** the Solid layer ships as shadcn items on the published core.
8. **MAR-296, not approved to start yet:** replace Base UI with UI SDK in the React layer.
