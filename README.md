# Ombra

Ombra (Catalan for “shadow”) is an open-source lightbox for React, Svelte, Vue, Solid, and plain HTML. The React version is distributed as a [shadcn registry](https://ui.shadcn.com): `shadcn add` copies the React source into your app and installs the behaviour under it, [`@useombra/core`](https://www.npmjs.com/package/@useombra/core), from npm. You can also copy the core and own every line. [DISTRIBUTION.md](DISTRIBUTION.md) explains the split.

The core is React, [Base UI](https://base-ui.com) Dialog, and Tailwind. There is no animation library in the core. The public API is composition-first: assemble triggers, slides, media, and controls in JSX, with editable defaults copied into your app. Two editable recipes, a grid gallery and a single-cover album, are built from the same parts. See the [composition guide](COMPOSITION.md) for the parts, the recipes, and the morph-engine spike at `/spike`.

The architecture has three layers: behavior primitives, editable styled parts, and ready-made recipes built from the same public parts. [MAR-64](https://linear.app/marciobarrios/issue/MAR-64/migrate-the-lightbox-spike-to-composable-primitives-and-gallery) tracks the migration for v0.1.

## Develop

Node.js 26 and pnpm 12: `mise install` (from `mise.toml`), or `nvm use` (from `.nvmrc`) for Node alone. `pnpm lint`, `pnpm format` and `pnpm typecheck` also need [Bun](https://bun.com) 1.5.0, the version CI pins.

```bash
pnpm install
pnpm dev
```

The docs app serves the home page and the spike at <https://ombra.localhost/spike>.

`pnpm dev` runs through [portless](https://portless.sh), which gives the dev server a stable HTTPS `.localhost` name instead of a port. The first run starts the proxy, which needs `sudo` once to bind port 443 and trust its local certificate; if a non-interactive run fails with "no TTY is available for sudo", start the proxy yourself with `pnpm exec portless proxy start --https`. In a git worktree the last segment of the branch name becomes a subdomain, for example `https://mar-123-fix-zoom.ombra.localhost`, so worktrees run side by side. A detached worktree has no branch name and would claim `ombra.localhost`, so set `PORTLESS_PREFIX` there. `pnpm exec portless list` shows the running URLs, and `PORTLESS=0 pnpm dev` skips the proxy and serves on a plain port (<http://localhost:3000>).

| Script                              | What it does                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`                          | Next.js dev server for `apps/docs`                                              |
| `pnpm build`                        | Registry JSON, the Next.js production build, then the test apps                 |
| `pnpm lint`                         | `bun lint`, including the vendored anti-slop plugin                             |
| `pnpm format` / `pnpm format:check` | `bun fmt`                                                                       |
| `pnpm typecheck`                    | `next typegen` and `bun check`; `svelte-check` and `vue-tsc` for Svelte and Vue |
| `pnpm test:e2e`                     | Playwright (Chromium, WebKit, and mobile device profiles)                       |
| `pnpm budget`                       | Core gzip size, animation libraries, and the overrun test                       |
| `pnpm registry:build`               | `shadcn build` into `apps/docs/public/r`, core copies from npm's newest release |
| `pnpm registry:validate`            | `shadcn registry validate` on `registry.json`                                   |

`pnpm test:e2e` expects a production build already, because Playwright starts `next start`, and serves the SvelteKit, Nuxt and Solid test apps 2000, 4000 and 6000 ports higher. It serves the build on a port derived from the checkout's path (3100 to 3999), so two worktrees can run the suite at the same time, each against its own server. A server already on that port fails the run rather than being tested; `E2E_PORT` picks another port. `pnpm start` alone serves on <http://127.0.0.1:3000>.

## Performance

The budget, how each number is measured, and the iPhone frame-time readout are in [PERFORMANCE.md](PERFORMANCE.md) and on the docs site at `/performance`. `pnpm budget` fails when the code the gallery and album load up front, Base UI excluded, gzips past 35 KB, when the zoom or pull gestures, which load on first use, land in it, or when the core imports an animation library. The Chromium suite fails when a sampled gesture frame passes 50 ms, or a frame of the page's first open uses more than 50 ms of main-thread CPU time.

## Install

Ombra needs a project set up for shadcn with Tailwind CSS 4 (`npx shadcn@latest init`). Then add the gallery recipe from the docs site:

```bash
npx shadcn@latest add https://www.useombra.dev/r/ombra-gallery.json
```

That copies the gallery recipe and every part it is composed from (the `ombra` item) into an `ombra` folder in your `components` alias's folder (`components/ombra/`, `src/components/ombra/` in a `src/` project, `app/components/ombra/` in React Router), adds `@base-ui/react` and `cn` to your dependencies, and appends the pull-to-dismiss styles to your global CSS. No animation library is installed. To compose your own lightbox from the parts, with no recipe file, add `ombra.json` instead; the album recipe is `ombra-album.json`. Import from the copied files through your components alias (`~/components/ombra/...` in React Router):

```tsx
import { OmbraGallery } from "@/components/ombra/ombra-gallery";
```

Svelte 5 projects set up for [shadcn-svelte](https://www.shadcn-svelte.com) install the same items with its CLI, from `/r/svelte/`:

```bash
npx shadcn-svelte@latest add https://www.useombra.dev/r/svelte/ombra-gallery.json
```

The guide at `/docs/svelte` covers Vite and SvelteKit setup, usage and upgrades.

Vue 3 projects set up for [shadcn-vue](https://www.shadcn-vue.com) do the same from `/r/vue/`, and the guide at `/docs/vue` covers Vite and Nuxt:

```bash
npx shadcn-vue@latest add https://www.useombra.dev/r/vue/ombra-gallery.json
```

Solid 2 projects use shadcn's own CLI, with the items under `/r/solid/`. It needs a `components.json` written by hand, which the guide at `/docs/solid` gives:

```bash
npx shadcn@latest add https://www.useombra.dev/r/solid/ombra-gallery.json
```

For plain HTML, Astro and other frameworks, the custom elements come from npm as `@useombra/web`, or from a CDN. The guide is at `/docs/web-components`.

To name the React items as `@ombra/<item>` (`npx shadcn add @ombra/ombra-gallery`, `npx shadcn search @ombra`), add `"registries": { "@ombra": "https://www.useombra.dev/r/{name}.json" }` to the project's `components.json`. `shadcn build` publishes the index, `/r/registry.json`, next to the items, which `shadcn search`, `shadcn list` and the shadcn MCP server read.

The repository is public, so the docs site's URL is the only install path; it needs no token. To install from a branch or a fork instead, build the registry (`pnpm registry:build`) and serve `apps/docs/public/r` over HTTP. Items name the Ombra items they depend on by their `https://www.useombra.dev/r/<name>.json` URL, so replace that prefix in the built files with your server's `/r/` URL first, or `shadcn add` mixes your build with the published items (and fails on an item the site does not have yet). `pnpm test:install` does exactly this against a local server.

Each registry item has a docs page with a Copy prompt button for a coding agent (`/docs/ombra`, and the same path for every other item, such as `ombra-gallery`). The prompt is generated from this file's `title`, `description` and `docs`, the component props, and the usage example in `apps/docs/examples`, which the docs app typechecks. `/llms.txt` lists the pages, and every docs page is also served as Markdown with no site chrome (`/docs/ombra.md`).

## Registry

`registry.json` at the repo root is the install entry. `pnpm registry:build` writes `apps/docs/public/r` (gitignored), taking the copied core files from the newest core release on GitHub, so the docs site can serve the built items, and `pnpm registry:validate` checks it (CI runs both). Every file has a `target` in `@components/ombra/`, because the files import each other relatively; without it shadcn would split them across `components/`, `lib/` and `hooks/`. The `@components/` prefix makes shadcn (4.7 and later) put the folder where the consumer's `components` alias points. Items:

Each file belongs to exactly one item. An item that imports another item's files names it in `registryDependencies` by its URL, so `shadcn add` installs it too:

- `ombra` — the parts and the viewer. It depends on `ombra-zoom` and on `@useombra/core` from npm. Its `css` carries the pull styles, which the docs app keeps in `globals.css`.
- `ombra-core` — the behaviour under the parts, with no framework import: gallery state, gesture arbitration, the open and close, slide track, pull and zoom controllers and their maths. It depends on `ombra-morph`. The other items use the npm package instead, so this one is only for owning the core's source; the installation guide covers it, and it has no docs page of its own.
- `ombra-morph` — geometry, FLIP / View Transition helpers, and the frame sampler.
- `ombra-zoom` — `useZoom` over the core's zoom: pinch, double-tap, ctrl+wheel, and Safari trackpad-pinch zoom, up to the photo's natural size, and the reducer helper the viewer shares. It depends on `@useombra/core` from npm.
- `ombra-gallery` and `ombra-album` — the recipes (`registry:block`), each depending on `ombra`. `ombra-gallery` also carries `gallery-layout.ts`, which only the gallery and its layouts use.
- `ombra-bento` and `ombra-mosaic` — gallery layouts (`registry:block`), each depending on `ombra-gallery`.
- `ombra-example-*` — one item per docs example. They share the demo photos through `ombra-example-photos`.

Each file exports its own parts; there is no barrel file, so an optional item never rewrites a file another item installed. Import from the file: `@/components/ombra/ombra-root`. Zoom and the controls stay in `ombra`, because the viewer and the dialog import them.

### Svelte, Vue and Solid items

`registry/svelte/registry.json` lists the Svelte layer's items: `ombra`, `ombra-gallery`, `ombra-album`, `ombra-bento` and `ombra-mosaic`. `pnpm registry:build` also builds these, with shadcn-svelte's CLI, into `apps/docs/public/r/svelte`. It adds the React `ombra` item's global CSS and each file's version line on the way, so the Svelte sources carry neither. `pnpm test:install svelte-vite sveltekit` installs them into fresh projects.

`registry/vue/registry.json` does the same for the Vue layer, with the same item names. shadcn-vue's CLI builds it into `apps/docs/public/r/vue`, and `pnpm test:install vue-vite nuxt` installs it.

`registry/solid/registry.json` does the same for the Solid layer. shadcn's own CLI builds it into `apps/docs/public/r/solid`, and `pnpm test:install solid-vite` installs it.

### Releases

Copied source has no package version, so every library file (not the examples) ends with one line naming the Ombra release and its item. It is the last line because `shadcn add` drops any comment above a file's first statement. The root `package.json` `version` is the release. To cut one:

1. Bump `version` in the root `package.json`.
2. Run `pnpm registry:stamp`, which rewrites every React file's version line from it. The Svelte, Vue and Solid files get theirs when the registry is built.
3. Add the release to the top of `releases` in `apps/docs/lib/upgrading.ts`: the date, the breaking changes in the public parts, and the changed files per item. The docs site renders it at `/docs/changelog`.

The `unit` project fails while a version line or the changelog's newest release names another version.

The behaviour core and the custom elements (`@useombra/web`) each have their own version and release to npm through `.github/workflows/release.yml`: a change to either adds a changeset with `pnpm changeset`. See [DISTRIBUTION.md](DISTRIBUTION.md#release-process).

## Deploying the docs app

One Vercel project, rooted at the docs app. Do not create the project from this repo automatically.

- Root Directory: `apps/docs`
- Install: default is fine when Vercel installs the pnpm workspace from the repository root. If the install runs inside `apps/docs` and cannot see the lockfile, set it to `cd ../.. && pnpm install --frozen-lockfile`.
- Build: the package script, `pnpm --dir ../.. run registry:build && next build`
- Output: `apps/docs/.next`
- Node.js 26 (`engines` in `apps/docs/package.json`, the Vercel root directory; it overrides the project setting)

## Layout

- `apps/docs` — Next.js App Router docs shell and the `/spike` page
- `apps/sveltekit` — private SvelteKit app that tests the Svelte layer on a server
- `apps/nuxt` — private Nuxt app that tests the Vue layer on a server
- `apps/solid` — private Solid 2 app that tests the Solid layer on a server
- `registry/ombra` — source copied by the registry. It is also a private workspace package so TypeScript and Next can resolve React from outside `apps/docs`.
- `registry/svelte` — the Svelte 5 layer and its shadcn-svelte registry
- `registry/vue` — the Vue 3 layer and its shadcn-vue registry
- `registry/solid` — the Solid 2 layer and its shadcn registry
- `registry/web` — `@useombra/web`, the Web Components layer, an npm package with a CDN build
- `registry/core` — `@useombra/core`, the behaviour with no framework import: state, gestures, morph, slide track, pull and zoom. Published to npm; the `ombra-core` and `ombra-morph` items ship its files.
- `tools/core-package` — the core's npm build, and the check of its tarball (`pnpm core:check`)
- `tools/web-package` — the same for the custom elements, with their CDN build and stylesheets (`pnpm web:check`)
- `tools/oxlint/anti-slop` — vendored [anti-slop](https://github.com/dmmulroy/anti-slop) plugin (see `UPSTREAM`)
- `e2e` — Playwright tests

See `AGENTS.md` for conventions and `SPIKE.md` for the engine comparison.
