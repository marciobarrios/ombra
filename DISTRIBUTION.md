# How Ombra is distributed

Decision record for MAR-295, approved on 22 December 2026. It says what ships on npm, what ships on a registry, and which dependencies are allowed. MAR-298 carries it out.

**Today:** nothing is on npm. The registry copies every file, the core's included, and the React viewer uses Base UI. The sections below describe the target, and [Order of work](#order-of-work) lists what is left.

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
| `gallery-layout.ts`                                                                                           | `registry/ombra`                   | the `ombra-gallery` item |
| Global CSS the viewer needs                                                                                   | the `css` field in `registry.json` | the `ombra` item         |

The test for a new file: if it needs a framework, a Tailwind class or markup, it belongs to a layer. Everything else belongs to the core. `gallery-layout.ts` imports no framework but stays in the layer, because it spells out Tailwind classes that Tailwind must find in the project's own source.

Other frameworks follow the same split. A layer uses its framework's shadcn-style registry where the format fits, and an npm package under `@useombra` where it doesn't. Each variant's issue records its choice.

## Package name

`@useombra/core`. The npm scope matches the site, useombra.dev, and leaves room for packages such as `@useombra/web`.

The working name was `@ombra/core`, but npm already has an `@ombra` scope that isn't known to be ours, and the unscoped `ombra` package belongs to someone else. The workspace package keeps the name `@ombra/core` until MAR-298 renames it and its imports in one change. The shadcn namespace `@ombra/<item>` is unrelated to npm and stays.

## What the package contains

- ES modules and type declarations, one file per module and not bundled, so an `import()` of the zoom and pull engines still loads them on first use.
- Relative imports in the built files carry the `.js` extension, because servers that leave packages unbundled load them with Node's own ESM loader.
- One subpath per module that a layer imports, such as `@useombra/core/viewer`. The `exports` map lists them one by one; a module that is not listed is private. There is no root export.
- The same compatibility floor as registry code: TypeScript 5, 6 and 7, no `@types/node`, no library API newer than ES2022.

## Versioning

The core and the registry have separate versions.

- **The core** has its own semver version in `registry/core/package.json`. A core fix does not restamp the copied files.
- **The registry** release stays the root `package.json` version, written as the last line of each copied file.

A core change is breaking when a layer already copied into a project would stop compiling or behave wrongly with it. That covers more than exported names and types:

- the contract each controller sets in its doc comments: the callbacks it calls, and when the layer must call its methods;
- the `data-slot` names, data attributes and CSS variables the core reads or writes, and any CSS a layer must add;
- the lowest browser and TypeScript versions supported.

Before 1.0, a breaking change raises the minor version and everything else raises the patch, so `^0.2.0` takes fixes and never a break.

## Release process

1. A pull request that changes the core adds a [Changesets](https://github.com/changesets/changesets) entry, which holds the version bump and the changelog line.
2. Changesets keeps a version pull request open. Merging it is the decision to release.
3. A GitHub Actions job packs the core with pnpm and publishes the tarball with the npm CLI, through npm [trusted publishing](https://docs.npmjs.com/trusted-publishers). That needs no stored npm token and adds provenance by itself. Pull requests run the same job as a dry run.

Registry releases keep the process in the [README](README.md#releases).

**The core goes first.** Every merge to `main` deploys the registry, so an item must never need a core version that npm doesn't have yet. A change that needs both lands as two pull requests: the core change and its release, then the layer change with the raised range. CI must run the install check against the published version in the range, and also against a tarball of the same commit when the core changed. For the same reason, the copied core files (`ombra-core` and `ombra-morph`) are the TypeScript source of the newest published core in the range, taken from its release tag rather than from `main`, so they always match the layer next to them.

## How registry items declare the core

An item that imports the core lists it in `dependencies` with a caret range, and no longer names `ombra-core` in `registryDependencies`:

```json
"dependencies": ["@base-ui/react", "cn", "@useombra/core@^0.2.0"]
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

`pnpm budget` already measures the two halves apart, from the source in this repo, minified and gzipped:

| Number                       | What it covers                                                              | Check                                     |
| ---------------------------- | --------------------------------------------------------------------------- | ----------------------------------------- |
| Core alone                   | every export of every core module the recipes load, first-use code included | exact size                                |
| React layer alone            | the gallery and album recipes, with the core left external                  | exact size                                |
| Core + React layer, up front | the recipes and everything they import statically                           | exact size, and the ceiling (34 KB today) |
| Core + React layer, total    | the same, plus the zoom and pull code behind `import()`                     | exact size                                |

The split changes none of this. The ceiling stays on core + React up front, because that is what a visitor downloads, whichever way the core was installed. The framework, the dialog library and `cn` stay outside every number. Each new framework layer adds its own "layer alone" line and leaves the core's line unchanged. Current sizes are in [PERFORMANCE.md](PERFORMANCE.md#size).

## Order of work

1. **Reserve the name.** Create the npm organisation `useombra` and publish a public `0.0.0` placeholder of `@useombra/core` (`npm publish --access public`). Leave trusted publishing for step 2: npm drops a new configuration that has not published within two days.
2. **MAR-298:** rename the workspace package, add the build and the release job, switch the React items to the npm dependency, and document both install modes.
3. **MAR-296, not approved to start yet:** replace Base UI with UI SDK in the React layer.
