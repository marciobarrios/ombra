import { defineConfig, devices } from "@playwright/test";

import { nuxtPort, serverPort, solidPort, svelteKitPort } from "./e2e/server-port";

// Each worktree serves its build on a port of its own, so two checkouts can run the suite at the
// same time without one testing the other's server. Set E2E_PORT to choose the port.
const port = serverPort(import.meta.dirname, process.env.E2E_PORT);

// Specs that test plain functions and files. They need no browser, so they run once. The core's
// sit in its own package.
const unitSpecs =
  /(e2e\/(gallery-layout|install-pool|registry-items|server-port)|registry\/(core|vue|solid)\/test\/[\w-]+)\.spec\.ts$/;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // The suite is expected to pass on the first attempt. A retry would hide a flake.
  retries: 0,
  // Playwright's default is half the cores. That left Chromium's tests, which mostly wait for
  // animations, with idle cores on GitHub's 4-core runners, and on a developer's machine it takes
  // half the cores while other worktrees work. CI runs WebKit with two (`ci.yml`).
  workers: 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  // Playwright always starts its own servers. A server already on the port fails the run instead
  // of being tested, because it may belong to another checkout.
  webServer: [
    {
      command: "pnpm --filter docs start",
      url: `http://127.0.0.1:${port}`,
      env: { PORT: String(port) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm --filter sveltekit preview --port ${svelteKitPort(port)}`,
      url: `http://127.0.0.1:${svelteKitPort(port)}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "pnpm --filter nuxt-app preview",
      url: `http://127.0.0.1:${nuxtPort(port)}`,
      env: { HOST: "127.0.0.1", PORT: String(nuxtPort(port)) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "pnpm --filter solid-app preview",
      url: `http://127.0.0.1:${solidPort(port)}`,
      env: { HOST: "127.0.0.1", PORT: String(solidPort(port)) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    { name: "unit", testDir: ".", testMatch: unitSpecs },
    { name: "chromium", testIgnore: unitSpecs, use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", testIgnore: unitSpecs, use: { ...devices["Desktop Safari"] } },
    { name: "chromium-mobile", testIgnore: unitSpecs, use: { ...devices["Pixel 7"] } },
    { name: "webkit-mobile", testIgnore: unitSpecs, use: { ...devices["iPhone 13"] } },
    // The frame sample runs after every other project, so no test competes with it for the CPU.
    {
      name: "frame-budget",
      testMatch: /frame-budget\.spec\.ts$/,
      grep: /Chromium flags a long frame/,
      dependencies: ["unit", "chromium", "webkit", "chromium-mobile", "webkit-mobile"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
