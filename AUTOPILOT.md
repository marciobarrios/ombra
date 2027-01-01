# Autopilot

Project settings for the global `autopilot` skill. These override its defaults.
Everything in `AGENTS.md` still applies (stack, state rules, Linear and PR rules).

## Basics

- Base branch: `main`. Merge method: `gh pr merge <n> --squash --delete-branch`.
- Linear team: MAR. Confirm the issue belongs to Ombra before starting.
- Package manager: pnpm 12 on Node 26 (`mise.toml`). Put the Node 26 bin first on `PATH`.
- Lint, format and typecheck need Bun 1.5.0 on `PATH`.

## Worktree setup

No local env files to copy. Run `pnpm install --frozen-lockfile`.

## Commands

Run all of these before opening the PR. The PR's CI runs unit specs, Chromium, mobile WebKit,
the frame budget and the primary install targets; `AGENTS.md` (Stack) says when to run one of
those locally too. The rest of the install matrix and the other browser projects run every
night and before an npm release.

```bash
pnpm lint
pnpm format:check   # fix with `pnpm format`
pnpm typecheck
pnpm budget
pnpm registry:validate
pnpm build
pnpm test:e2e --project=unit
pnpm test:e2e e2e/<touched>.spec.ts   # needs `pnpm exec playwright install chromium webkit` once
```

- Dev server: `pnpm dev` (docs app, Next.js dev) on `https://ombra.localhost`, via
  portless. In a worktree the branch is a subdomain; run `pnpm exec portless list`
  for the exact URL. If the proxy is not running, ask the user to start it with
  `pnpm exec portless proxy start --https` (it needs sudo once). `PORTLESS=0 pnpm dev`
  skips the proxy and serves on a plain port.
- For evidence, use the production server (`pnpm build && pnpm start`, on
  `http://127.0.0.1:3000`, or `PORT=<free port> pnpm start` when 3000 is taken).
- E2E: after `pnpm build`, Playwright starts its own `next start` on a port derived
  from the worktree's path, so parallel worktrees never share a server. It fails
  rather than test a server already on that port. `E2E_PORT` overrides the port.
- Playwright projects: `chromium`, `webkit`, `chromium-mobile` (Pixel 7),
  `webkit-mobile` (iPhone 13). Run one with `pnpm test:e2e --project=webkit-mobile`.

## Verification

- Ombra is a gesture- and animation-heavy image viewer. Most issues are
  **interaction** changes. The Playwright suite in `e2e/` is kept small on
  purpose: extend an existing spec only when the change is to core behaviour
  (open and close morph, navigation, pull to dismiss, zoom, focus, the
  `OmbraRoot` contract). Do not add a spec per edge case or per engine.
  At most one new browser test per feature; the rest goes in unit specs
  (see `AGENTS.md`). Run the specs you touched on all four projects.
- Motion or frame-time changes: use the spike's frame readout for before/after
  numbers; `e2e/frame-budget.spec.ts` is the CI guard.
- The iOS Simulator is useful for Safari-specific behaviour (WebKit desktop is
  not iOS Safari). In T3 Code, use the device tools and release the device with
  `device_close` when done.
- Never add "confirm on a real iPhone" to the feature PR. Device-only checks
  (feel, frame time, VoiceOver, Low Power Mode) go on the milestone's gate
  issue (MAR-12 spike, MAR-81 v0.1, MAR-82 v1), related to this issue. List
  the checks in the PR under **Verification gaps** without naming or linking the
  gate, since a mention moves it to In Progress in Linear. Note the PR in a
  comment on the gate instead.

## Evidence

- Interaction or animation change: screen recording before and after, from a
  mobile viewport (iPhone 13 size) on the spike page `apps/docs/app/spike`.
  Note the recorder's frame rate when smoothness is the point.
- Visual change: before/after screenshots in light **and** dark mode
  (the site follows `prefers-color-scheme`), desktop and mobile.
- State or flow change (`registry/core/src/gallery-state.ts` reducer, open/close
  lifecycle, engine hand-offs): Mermaid `stateDiagram-v2` of the events and
  transitions, before and after.

## Vercel Preview

- Previews: `on-demand`. Vercel builds `main` only (`git.deploymentEnabled`
  in `apps/docs/vercel.json`), so PRs get no Git Preview and no Vercel
  check. The free plan allows 100 deployments a day, shared with the
  Padelaso projects on the same team, and Previews for every push used
  them up. Daily deployment budget: 80.
- `vercel-watch` deploys a Preview of the `ombra` project from `apps/docs`
  once CI is green, only when the PR changes what people see on the docs
  site (registry components, examples, pages, styles). Changes to tests,
  tooling, the repo's Markdown files or CI get no Preview.
- When the Preview is skipped (no visible change, or the budget is used
  up), run the same checks on `pnpm dev` locally and say so in the PR.
- Depth: `full`. The docs site has no backend or user data, so drive the
  interactions on the Preview too.
- Production (the "before" side) is the live docs site from `main`.
- Open the Preview in the iOS Simulator's Safari as well as `agent-browser`:
  it's the closest automated check to a real iPhone, since desktop WebKit
  is not iOS Safari. Release the device with `device_close` afterwards.

## Production monitoring

- Production URL: https://www.useombra.dev (Vercel project `ombra`).
- After a merge: deployment Ready, smoke the home page, `/spike`, and the
  pages the issue touched (mobile and desktop), then Vercel runtime errors
  for 15 minutes.
- No logged-in area, so no test account.

## Merge rules

Auto-merge allowed at **low** risk when all checks are green. Never auto-merge
when the PR:

- adds a runtime dependency to the registry, even one `AGENTS.md` allows,
- changes `registry.json` item names or the public props/API of an `ombra-*`
  item (users copy these files, so a break can't be rolled back for them),
- relaxes a lint rule or touches `tools/oxlint/` or `oxlint.config.ts`,
- changes deploy config (`vercel.json`): a wrong pattern can stop production
  deploys,
- changes CI (`.github/workflows/`).

PRs have no Git-built Vercel check (see Vercel Preview); its absence is
expected, not a missing check.

## Don't

- Commit built registry JSON under `apps/docs/public/r`.
- Use `useState` anywhere, or add a lint disable for it.
- Commit `test-results/` or captures.
