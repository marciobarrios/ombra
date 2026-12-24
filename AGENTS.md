# Ombra agent notes

Ombra is a shadcn registry, not an npm component library. Users copy the framework layer and edit it. The behaviour core ships on npm, as `@useombra/core`. [DISTRIBUTION.md](DISTRIBUTION.md) records the split, versioning, releases and the copy-only option; read it before changing how anything ships.

Runtime dependencies:

- The core has none.
- A framework layer may use only its framework, the core, UI SDK (`@ui-sdk/core` and that framework's adapter, at an exact version while in beta) and `cn`.
- The React layer stays on `@base-ui/react` until MAR-296 replaces it with UI SDK. Do not add UI SDK to a React registry item before then, and never ship both.
- Every React item that imports the core lists `@useombra/core` in `dependencies`, all with the same caret range. The range must never need a version npm does not have yet: release the core first, then raise the range in a second pull request.
- Still not allowed: animation, gesture, carousel or state libraries, icon packages (docs examples may use one), a second dialog library, and small utility packages. Anything else needs a change to DISTRIBUTION.md first.

## Linear issues and pull requests

- Confirm that each Linear issue belongs to Ombra and matches the change before linking it.
- For every issue fully resolved by a PR, include a separate `Fixes MAR-123` line in the PR description, replacing the example with the actual issue identifier. A bare ID, branch name, or PR comment is not a substitute for an explicit closing keyword in the description.
- For partial work, investigations with remaining acceptance criteria, or related follow-ups, use `Refs MAR-123` (contributing work) or `Relates to MAR-123` (context only). Gate issues are the exception: see Real-iPhone verification. Do not use a closing keyword until the PR completes the issue's scope.
- Before handing off a PR, verify its saved description contains the intended closing lines and the issues are linked in Linear. Automatic completion requires the team's GitHub integration to map **On PR or commit merge** to **Done**; when multiple PRs implement one issue, completion waits for the final linked PR. See [Linear's GitHub integration docs](https://linear.app/docs/github).
- When reconciling stale issues, verify the implementing PRs have merged and the issue's acceptance criteria are satisfied, then mark the issue Done with links to the merged PRs. Keep issues open when implementation or required validation remains.

## Real-iPhone verification

- Feature issues must not wait on a physical iPhone. Accept them on automated evidence: the Playwright projects and, where useful, the iOS Simulator.
- Each milestone has one gate issue that collects every device-only check (feel, frame time, VoiceOver, Low Power Mode), run in one session near the end of the milestone: Spike is MAR-12, v0.1 MVP is MAR-81, v1 is MAR-82.
- When an issue has a check only a real device can judge, add it to its milestone's gate checklist and relate the two issues. Do not add "confirm on a real iPhone" to the feature issue's acceptance criteria.
- Keep a real-device check in a feature issue only when the issue cannot be judged at all without it, and say why in the issue.
- A failed gate check gets its own bug issue, linked from the gate.
- Never mention a gate issue in a PR description or commit message, not even with `Refs` or `Relates to`. Linear's GitHub integration moves any issue a new PR mentions to In Progress, and a gate must stay in Backlog until its session runs. Note the PR in a comment on the gate instead.

## Simulators and emulators

- When you finish testing on an iOS Simulator or Android Emulator, release it before your final reply: close every device you opened (in T3 Code, `device_close`). An open device keeps its claim, and other threads get `DEVICE_IN_USE` until it is released.
- Release only devices you opened. Never close another thread's session unless the user asks.
- Also stop any dev server you started for device testing.

## Stack

- pnpm 12 (`mise.toml` and `packageManager` in `package.json`), Node.js 26 (`mise.toml`, `.nvmrc`, and `engines` in `package.json`, which Vercel builds with). If an older Node sits earlier on `PATH` (a VM's `/exec-daemon/node`, a system package), put the Node 26 bin first before `pnpm`, `next`, `oxlint`, or Playwright. `pnpm budget` pins the exact gzip size measured with official Node builds, which bundle Chromium's zlib. A distro Node linked to the system zlib (Arch's `nodejs` package) measures about 100 bytes less and fails it, so run it with the Node from `mise.toml` (mise) or `.nvmrc` (nvm).
- React 19 and Next.js 16 (App Router, Cache Components) in `apps/docs`.
- TypeScript 7. Next 16.4 typechecks with the project-local `tsc` CLI. Leave that default alone (`useTypeScriptCli` stays on). TypeScript 7.0 has no programmatic API. `pnpm typecheck` runs `next typegen` first because `next-env.d.ts` and the route types are generated and gitignored.
- Tailwind CSS 4. Registry files are scanned with `@source "../../../registry"` in `apps/docs/app/globals.css`.
- shadcn on Base UI (`components.json` style `base-nova`). `lib/utils.ts` re-exports the `cn` package. Dialog primitives come from `@base-ui/react/dialog`.
- Oxlint and Oxfmt. The anti-slop plugin is vendored at `tools/oxlint/anti-slop` (ignored by both tools). `@oxlint/plugins` must match the installed `oxlint` version exactly. Record any rule relaxation with an inline comment saying why.
- `pnpm dev` runs through portless on `https://ombra.localhost` (a branch subdomain in a worktree; `pnpm exec portless list` shows it, `PORTLESS=0 pnpm dev` skips the proxy). Playwright serves the production build on a port derived from the checkout's path, never a fixed 3000, so worktrees can run the suite side by side. The README has the details.
- Playwright projects: `chromium`, `webkit`, `chromium-mobile` (Pixel 7), `webkit-mobile` (iPhone 13). WebKit here is not iOS Safari.
- Keep the Playwright suite small, so CI finishes it in a few minutes: every browser test runs four times, once per project. It covers core behaviour only (open and close morph, navigation, pull to dismiss, zoom, focus and accessibility, the `OmbraRoot` contract, the registry files), not edge cases, engines or spike experiments. Pull requests skip desktop `webkit`, which runs on every push to `main`. Specs that need no browser run once, in the `unit` project (`unitSpecs` in `playwright.config.ts`).
- Put decision logic in a pure module and cover its cases in the `unit` project. A crucial feature may also get one new browser test, for the one behaviour a user would notice that a unit spec cannot show. Add it to the existing spec for its area, reuse that spec's helpers, and keep it short, with no case an existing test already covers. If a change needs more than that, say so in the PR instead of growing the suite.
- Before handing off a change, run what CI runs (`.github/workflows/ci.yml`): `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm budget` and `pnpm registry:validate`, then `pnpm build` and the Playwright projects the change touches. `pnpm test:e2e` serves the last build, so rebuild first.
- `pnpm budget` compares exact sizes, so any change to the size of the core or the recipes updates `tools/budget/limits.ts` and `PERFORMANCE.md` in the same PR.
- The core behaviour specs run on two pages: the React bench and `/spike/vanilla`, the same viewer in plain DOM on `@useombra/core` and `@ui-sdk/core` (MAR-728). Wrap them in `describeGalleries` (`e2e/galleries.ts`) and open the page with `gallery.url(…)`. The vanilla page is a test bench, not a published variant: it imports no framework, and behaviour it lacks goes in the core. Specs for React-only parts (layouts, history, recipes) stay on the React page alone.
- `describeGalleries` runs those specs on `/spike/svelte` too, the Svelte variant's bench (MAR-742, MAR-743). `?bench=root` there is `/spike/root` on the Svelte root, so `e2e/ombra-root.spec.ts` runs on both; `?bench=zoom` and `?bench=video` hold the zoom and video galleries. `?bench=recipes` shows the Svelte recipes, and `/spike/recipes` the React ones: a spec in `e2e/ombra-album.spec.ts` compares every element and its box, so a change to one recipe's markup goes in every variant (MAR-744).
- `apps/sveltekit` is a private SvelteKit app that renders the Svelte recipes on a server (MAR-745); the Next.js bench only mounts them in the browser. `/` holds every recipe and `/open` a gallery that starts open. `pnpm build` makes a development build of it, so Svelte's and UI SDK's warnings reach the console, and one test in `e2e/ombra-root.spec.ts` fails on any. Playwright serves it 2000 ports above the docs app.
- `describeGalleries` runs them on `/spike/vue` as well, the Vue variant's bench (MAR-772, MAR-773), with the same `?bench=root`, `?bench=zoom`, `?bench=video` and `?bench=recipes` (MAR-774).
- `apps/nuxt` (package `nuxt-app`) is the same for the Vue recipes, on Nuxt's server (MAR-775): the same two pages, a development build of Vue through `vite.mode`, and the same test. Playwright serves it 4000 ports above the docs app.

## Registry

- Item names are `ombra-*`.
- Source lives in `registry/ombra` (React) and `registry/core/src` (behaviour). `registry/package.json` exists only so the workspace can resolve `react` and `@base-ui/react` for files outside `apps/docs`; it is not published. Paths in `registry.json` are relative to that file, and the CLI resolves them from the process cwd, so build from the repo root.
- Built JSON under `apps/docs/public/r` is generated. Do not commit it.
- Every registry file needs `target: "@components/ombra/<file>"`, because the files import each other relatively and shadcn resolves that prefix against the consumer's `components` alias. An example's Next.js pages keep `app/...` targets. A relative import must point at a file in the same item, or in an Ombra item it names in `registryDependencies` by its `https://www.useombra.dev/r/<name>.json` URL.
- Each file belongs to exactly one item. A file another item imports stays in the item that owns it, and the importer depends on that item. There is no barrel file: each file exports its own parts, so adding an item never rewrites another's file.
- Every library file (not the examples) ends with a one-line version comment naming the Ombra release and its item; it is last because `shadcn add` drops comments above a file's first statement. A new file gets it from `pnpm registry:stamp`. A release bumps the root `package.json` version, runs the stamp and adds the release to `apps/docs/lib/upgrading.ts`, which renders `/docs/changelog` (README, Releases).
- Global CSS the viewer needs ships through the item's `css` in `registry.json`, never only through the docs app's `globals.css`. The pull, chrome, morph and edge cue styles live in both; keep them the same (`e2e/registry-items.spec.ts` checks every declaration).
- Registry code must compile in a consumer's project: TypeScript 5, 6 and 7, no `@types/node`, no library API newer than ES2022 (`toSorted`, `findLast`), with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax` on. It must also pass the React Compiler lint rules, which create-next-app turns on.
- The Svelte items live in `registry/svelte/registry.json`, and shadcn-svelte users add them from `/r/svelte/<item>.json` (MAR-746). `pnpm registry:build` builds them with shadcn-svelte's CLI, from a copy to which it adds the React `ombra` item's CSS and each file's version line, so neither is written in the Svelte sources. A new file in `registry/svelte/src` goes in exactly one item, with target `ombra/<file>`; an item names another as `local:<name>`. `/docs/svelte` documents them, and `pnpm test:install svelte-vite sveltekit` installs them. Its examples, `apps/docs/examples/svelte`, compile there and nowhere else.
- The Vue items live in `registry/vue/registry.json`, and shadcn-vue users add them from `/r/vue/<item>.json` (MAR-776). They build the same way (`tools/registry/layers.ts`), with shadcn-vue's CLI. A new file in `registry/vue/src` goes in exactly one item, with no target: the build puts it in `ombra/`. An item names another by its `https://www.useombra.dev/r/vue/<name>.json` URL. `/docs/vue` documents them, `pnpm test:install vue-vite nuxt` installs them, and `apps/docs/examples/vue` compiles only there.
- `pnpm test:install` checks that by installing every item into fresh consumer projects. It needs the network; the header of `tools/install-check/install-check.ts` covers its targets and flags. When a change alters what an item installs (files, targets, dependencies, CSS), it fails until you run `pnpm test:install items --item <name> --update-snapshots` and commit the snapshot. Fixture versions in `tools/install-check/fixtures.ts` are exact: bump them on purpose. It installs the published core; `--core checkout` installs a tarball of this checkout instead, and is the only mode that compares the snapshots of `ombra-core` and `ombra-morph`.
- The API reference (`/docs/api`, its Markdown, and the item pages' tables) comes from `apps/docs/lib/item-surface.ts`. A change to a public part's props, parameters or return value updates that file in the same PR: `pnpm typecheck` runs `tools/api-types/generate.ts`, which writes a type check for every row (gitignored `api-types.generated.ts`), and the `unit` project checks each documented `data-slot`, data attribute and CSS variable against the registry source.
- The spike UI may live in `apps/docs/app/spike`. Promote something into `registry/ombra` only when the behaviour is worth keeping.

## Behaviour core

- The behaviour lives in `registry/core`, the workspace package `@useombra/core` (MAR-297): state, gesture arbitration, geometry, the morph engines, and the viewer, open and close, slide track, pull and zoom controllers. **New behaviour goes in the core, not in a hook.** A React hook only creates a controller in an effect, passes it refs, and dispatches a reducer action from its callbacks (`use-pull.ts`, `use-zoom.ts`). `useOmbraViewer` does the same for the viewer, and `OmbraSlides` for the track.
- A change to `registry/core/src` adds a changeset (`pnpm changeset`): patch, or minor for a break that DISTRIBUTION.md defines. A module a layer starts to import goes in both `exports` and `publishConfig.exports` of `registry/core/package.json`. `pnpm core:check` builds the npm tarball and checks it; it needs the network.
- The core imports nothing but its own modules: no React, no React types, no package. `e2e/registry-items.spec.ts` fails on any other import, and `pnpm typecheck` compiles the core alone with no `@types`. Its unit specs sit in `registry/core/test` and run in the `unit` project.
- A controller (`createViewer`, `createMorphDriver`, `createSlideTrack`, `createPull`, `createZoom`) takes live values and callbacks and returns its methods and a `destroy()`. A live value is a `{ current }` box (`live.ts`), which a React ref already is. Values that change every frame stay in those boxes and in CSS variables.
- What a framework layer must give each controller, and when it must call each method (before paint, after each render, on unmount), is in the doc comments on its types in `viewer.ts`, `morph-driver.ts` and `slide-track.ts`. Read them before changing a controller or the hook that wraps it, and update them with the contract.
- A view transition's update must show the new state in the DOM by the time it returns (React's `flushSync`) or by the time its promise settles (Vue's `nextTick`, Svelte's `tick`). Put whatever finds and names the new elements in `afterUpdate`, never after the update inline.
- `registry/svelte` is the Svelte 5 layer, the private workspace package `@ombra/svelte`. It ships as shadcn-svelte items (see Registry, MAR-746). It keeps the React parts' names, `data-slot`s, data attributes and CSS variables, and hands the core's `commit` to `flushSync`. `pnpm typecheck` runs `svelte-check` on it with its own TypeScript 6, because `svelte-check` needs the programmatic API TypeScript 7.0 lacks. The docs app compiles it with `svelte-loader`, for the browser only.
- `registry/vue` is the Vue 3 layer, the private workspace package `@ombra/vue`. It ships as shadcn-vue items (see Registry, MAR-776). It hands the core's `commit` a promise that settles after `nextTick()`. Vue runs post-flush watchers in the order they were triggered, usually an ancestor's first, so the parts' after-render work goes through `useEffects` (`effects.ts`), which runs a part's effects before its ancestors', as React and Svelte do; the core's contracts depend on that order. `pnpm typecheck` runs `vue-tsc` on it with TypeScript 6. The docs app compiles its `.vue` files with `apps/docs/vue-sfc-loader.cjs`, because `vue-loader` needs a webpack plugin Turbopack cannot run.
- `gallery-layout.ts` stays in `registry/ombra` for good: it spells out Tailwind classes, which Tailwind must find in the consumer's own source. The Svelte and Vue recipes import it from there.
- The React layer imports the core as `@useombra/core/<module>`. Consumers get it from npm. The `ombra-core` and `ombra-morph` items are the copy-only option: they ship the core's files into the same `components/ombra` folder, so file names in the core and in `registry/ombra` must not collide. `tools/registry/build.ts` takes those files from the Git tag of the newest core release in the range, never from this checkout, so always build with it (`pnpm registry:build`, needs the network), never with a bare `shadcn build`.

## Styles

Ombra works under a strict style Content Security Policy (`style-src 'self'`, no `'unsafe-inline'`, no nonce), MAR-85. Registry source and recipes render no `<style>` elements, no `style="…"` attributes and no React `style={…}` props. Styling goes through Tailwind classes, `data-*` state attributes and CSS variables declared in CSS. The strict CSP test in `e2e/spike.spec.ts` fails on any `securitypolicyviolation`.

Two exceptions:

1. **Runtime writes from gesture and animation code**: `el.style.transform`, `style.setProperty("--ombra-pull-live", …)`, WAAPI `el.animate`. They carry per-frame values no class can express, and CSP does not block CSSOM writes. Keep them out of render output.
2. **CSS that Tailwind cannot express** goes in the `ombra` item's `css` in `registry.json` (and the same in `globals.css`), never in markup: the `ombra-edge-fade` keyframe, used through the `animate-ombra-edge-fade` class its `cssVars.theme` registers, and the view transition pseudo-elements, which no element's class can reach. Keep it to that minimum.

A continuous number a layout renders on the server (a tile's ratio, its top in the masonry) travels as digit classes, MAR-593: one literal Tailwind class per decimal digit sets a custom property, and a `calc()` adds them up. `digitClasses` builds them in `registry/ombra/gallery-layout.ts`, whose source comment spells out every class it can build so Tailwind generates them. A number that only exists on the client, such as `OmbraMedia`'s measured ratio, goes through `style.setProperty` in a ref callback instead.

## State

- Never use `useState`, in the registry or the docs app. Oxlint enforces this with `no-restricted-imports`, which also bans the default `react` import so `React.useState` cannot slip through. Import hooks by name. There is no exception or disable comment. If the rule ever seems wrong, change it here first.
- Use `useReducer` with actions named after events (`open-requested`, `opened`, `pull-started`), not commands or setters (`open`, `set-index`). A new piece of state means a new action and a transition, not another loose flag.
- For an external source (matchMedia, a store), use `useSyncExternalStore`.
- The gallery's core state lives in `registry/core/src/gallery-state.ts` with no React import, so other variants can reuse the reducer (MAR-40). Keep DOM nodes and `Animation` objects out of it. DOM-derived state (decoded photos, strip overflow, the track node) stays in a local reducer in the component.
- `OmbraRoot` (`registry/ombra/ombra-root.tsx`) owns that reducer and identifies items by stable string IDs, never by index (MAR-138). It decides open and active-item state, controlled or not; the viewer is its driver, runs the morphs, and reports phases back. Ask through `requestOpen`, `requestClose` and `requestActive`, so a controlled parent can refuse. Indices stay only as positions in the viewer's DOM lists. The browser contract specs run on the `/spike/root` bench.
- `useReducer` does not bail out early: dispatching an action that changes nothing still re-runs the component. Before dispatching from a hot path (scroll, resize, pointer move), use `useReducerWithBailout` from `registry/ombra/use-reducer-with-bailout.ts`, which drops actions that change nothing. The reducer must return the same state object when nothing changes.
- Values that change every frame stay out of React state, in refs or CSS variables such as `--ombra-pull-live`.

## Viewer behaviour

Before any change to the viewer, its morph engines (FLIP, View Transitions, fade), zoom, pull to dismiss, gestures, focus, or its theming and CSS variables, read [VIEWER-BEHAVIOUR.md](VIEWER-BEHAVIOUR.md). It records the decisions, their reasons and the MAR issues behind them.
