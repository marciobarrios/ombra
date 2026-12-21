# Ombra agent notes

Ombra is a shadcn registry, not an npm component library. Users copy files. Do not add a runtime dependency to the core beyond React, `@base-ui/react`, and `cn`.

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
- Keep the Playwright suite small. It covers core behaviour only (open and close morph, navigation, pull to dismiss, zoom, focus and accessibility, the `OmbraRoot` contract, the registry files), and CI should finish it in a few minutes. Every browser test runs four times, once per project. CI runs each project in its own job; pull requests skip desktop `webkit`, which runs on every push to `main`. Do not add a spec per edge case, engine or spike experiment. Specs that need no browser run once, in the `unit` project (`unitSpecs` in `playwright.config.ts`).
- Add a browser test only for a crucial feature, and only what a unit spec cannot show. Put decision logic in a pure module and cover its cases in the `unit` project; the browser test then checks the one behaviour a user would notice. A feature gets at most one new browser test, added to the existing spec for its area, reusing that spec's helpers rather than adding new ones. Keep each test short: no step-by-step tours of every input, and no case that an existing test already covers. If a change needs more than that, say so in the PR instead of growing the suite.

## Registry

- Item names are `ombra-*`.
- Source lives in `registry/ombra` (React) and `registry/core/src` (behaviour). `registry/package.json` exists only so the workspace can resolve `react` and `@base-ui/react` for files outside `apps/docs`. `shadcn build` does not publish that package file. Run the build from the repo root with `pnpm registry:build`, which runs `shadcn build` and then points the core's imports at the copied files (see Behaviour core). Paths in `registry.json` are relative to that file, and the CLI resolves them from the process cwd.
- Built JSON under `apps/docs/public/r` is generated. Do not commit it.
- Every registry file has `target: "@components/ombra/<file>"`, because the files import each other relatively. shadcn (4.7 and later) resolves the `@components/` prefix against the consumer's `components` alias, so the folder lands where the app's imports resolve: `components/ombra`, `src/components/ombra`, or `app/components/ombra` in React Router (MAR-591). An example's Next.js pages keep `app/...` targets. A new file needs one too, and a relative import must point at a file in the same item, or in an Ombra item it names in `registryDependencies` by its `https://www.useombra.dev/r/<name>.json` URL, as the gallery layouts do with `ombra` (`e2e/registry-items.spec.ts` checks both).
- Each file belongs to exactly one item (MAR-87). Files another item imports stay in the item that owns them, and the importer depends on it: `ombra` depends on `ombra-core`, `ombra-morph` and `ombra-zoom`, `ombra-zoom` on `ombra-core`, `ombra-core` on `ombra-morph`, the layouts on `ombra`, the examples on `ombra-example-photos`. No barrel file: each file exports its own parts, so adding an item never rewrites another's file.
- Every library file (not the examples) ends with a one-line version comment naming the Ombra release and its item; it is last because `shadcn add` drops comments above a file's first statement. A new file gets it from `pnpm registry:stamp`. A release bumps the root `package.json` version, runs the stamp and adds the release to `apps/docs/lib/upgrading.ts`, which renders `/docs/changelog` (README, Releases).
- Global CSS the viewer needs ships through the item's `css` in `registry.json`, never only through the docs app's `globals.css`. The pull, chrome, morph and edge cue styles live in both; keep them the same (`e2e/registry-items.spec.ts` checks every declaration).
- Registry code must typecheck in a consumer's project: TypeScript 5, 6 or 7, no `@types/node` (Vite). `pnpm test:install` checks it: for every item it runs the docs' `shadcn add` snippet against a fresh build in a new Vite-style project, then typechecks the installed files and the item's docs example with each compiler. The project starts on shadcn's Base UI base; the library items (not the examples) also install into one on the UI SDK base, which has no Base UI of its own. Then it adds every item to each project setup in `tools/install-check/fixtures.ts` (Next.js 16 with and without `src/`, Vite, custom `components.json` aliases, shadcn's Radix base, React Router 8 framework mode, shadcn's `--monorepo` template) and runs that project's typecheck, production build and lint (the monorepo's lint checks nothing, so it runs only typecheck and build). The monorepo's shared tsconfig types against ES2022, like React Router's, so registry code uses no newer library API (`toSorted`, `findLast`), and its pnpm workspace needs the items' packages (Base UI, `cn`, `@tanstack/react-virtual`) added to the app by hand, as the troubleshooting guide says. Every consumer turns on `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax`, so registry code must compile with them. Fixture versions are exact: bump them on purpose. `pnpm test:install <target>` runs one target (`items` or a fixture name), and `--item <name>` limits `items` to one item. On the Base UI base, `items` also compares each item's `shadcn add --dry-run` output (files, targets, dependencies, CSS) and its `--diff` after the install with `tools/install-check/snapshots/<item>.txt`. A change to what an item installs fails until you update the snapshot on purpose: `pnpm test:install items --update-snapshots` (with `--item <name>` for one), and commit it. The `unit` project checks the installation guide and each example's Install section against a fresh `shadcn build`. It installs from a local server, which points the items' `useombra.dev` dependencies back at itself. It needs the network (npm and shadcn's registry), so CI runs it in its own jobs, only when a pull request changes the registry, its examples or the check.
- The API reference (`/docs/api`, its Markdown, and the item pages' tables) comes from `apps/docs/lib/item-surface.ts`. A change to a public part's props, parameters or return value updates that file in the same PR: `pnpm typecheck` runs `tools/api-types/generate.ts`, which writes a type check for every row (gitignored `api-types.generated.ts`), and the `unit` project checks each documented `data-slot`, data attribute and CSS variable against the registry source.
- The spike UI may live in `apps/docs/app/spike`. Promote something into `registry/ombra` only when the behaviour is worth keeping.

## Behaviour core

- The behaviour lives in `registry/core`, the private workspace package `@ombra/core` (MAR-297): state, gesture arbitration, geometry, the morph engines, and the pull and zoom controllers. **New behaviour goes in the core, not in a hook.** A React hook only creates a controller in an effect, passes it refs, and dispatches a reducer action from its callbacks (`use-pull.ts`, `use-zoom.ts`).
- The core imports nothing but its own modules: no React, no React types, no package. `e2e/registry-items.spec.ts` fails on any other import, and `pnpm typecheck` compiles the core alone with no `@types`. Its unit specs sit in `registry/core/test` and run in the `unit` project.
- A controller (`createPull`, `createZoom`) takes live values and callbacks and returns its methods and a `destroy()`. A live value is a `{ current }` box (`live.ts`), which a React ref already is. Values that change every frame stay in those boxes and in CSS variables.
- A view transition's update must show the new state in the DOM by the time it returns (React's `flushSync`) or by the time its promise settles (Vue's `nextTick`, Svelte's `tick`). Put whatever finds and names the new elements in `afterUpdate`, never after the update inline.
- Still in React, for the next steps of MAR-297: the flight and view transition driver in `ombra-viewer.tsx`, the track in `ombra-slides.tsx`, and `use-page-zoom-guard.ts`. `gallery-layout.ts` stays in `registry/ombra` for good: it spells out Tailwind classes, which Tailwind must find in the consumer's own source.
- The React layer imports the core as `@ombra/core/<module>`. The package is not on npm, so the `ombra-core` and `ombra-morph` items ship its files into the same `components/ombra` folder, and `tools/registry/build.ts` rewrites those imports to `./<module>` in the built JSON. Always build with it (`pnpm registry:build`), never with a bare `shadcn build`. In the core and in `registry/ombra`, file names must not collide.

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
