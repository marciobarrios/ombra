/**
 * The install matrix's browser smoke test: after a fixture's production build, serve it and,
 * on Chromium and WebKit, open the smoke gallery from its first tile, press ArrowRight to the
 * next photo, close with Escape, and check that focus returns to that photo's tile. The full
 * behaviour suite lives in `e2e/`; this only shows that an installed copy works in a consumer's
 * app.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";

import { chromium, expect, webkit } from "@playwright/test";

/** The section the examples page wraps the smoke gallery in. */
export const smokeGalleryLabel = "Smoke gallery";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      // SAFETY: a server listening on a TCP port reports an AddressInfo, not a pipe name.
      const { port } = server.address() as AddressInfo;

      server.close(() => resolve(port));
    });
  });
}

async function waitForPage(url: string, server: { exited: boolean; output: () => string }) {
  const deadline = Date.now() + 60_000;

  while (Date.now() < deadline) {
    if (server.exited)
      throw new Error(`The server exited before serving ${url}\n${server.output()}`);

    try {
      const response = await fetch(url);

      if (response.ok) return;
    } catch {
      // Not listening yet.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`${url} did not answer within 60 seconds\n${server.output()}`);
}

/** Set on `<html>` by a Solid, Svelte or Vue fixture's page once it runs in the browser. */
export const PAGE_READY = "data-page-ready";

/** Serves the built fixture with `serve(port)` and runs the smoke test against it. */
export async function smokeTest(
  dir: string,
  serve: (port: number) => readonly string[],
  log: (line: string) => void,
): Promise<void> {
  const port = await freePort();
  const [command = "", ...args] = serve(port);
  const url = `http://127.0.0.1:${port}/`;

  log(`${command} ${args.join(" ")}`);

  // Its own process group, so closing it also stops the server npx starts.
  const child = spawn(command, args, { cwd: dir, detached: true, env: { ...process.env } });
  let output = "";
  const server = { exited: false, output: () => output };

  child.stdout.on("data", (chunk: Buffer) => (output += chunk));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk));
  child.on("exit", () => (server.exited = true));

  try {
    await waitForPage(url, server);

    for (const browserType of [chromium, webkit]) {
      const browser = await browserType.launch();

      try {
        const page = await browser.newPage({ reducedMotion: "no-preference" });
        const errors: string[] = [];

        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(url);

        const tiles = page
          .getByRole("region", { name: smokeGalleryLabel })
          .locator("[data-slot=ombra-trigger]");

        const dialog = page.getByRole("dialog");

        // A click before hydration does nothing.
        await expect
          .poll(() =>
            tiles
              .first()
              .evaluate(
                (tile, ready) =>
                  document.documentElement.hasAttribute(ready) ||
                  Object.keys(tile).some((key) => key.startsWith("__reactProps")),
                PAGE_READY,
              ),
          )
          .toBe(true);
        await tiles.first().click();
        await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute(
          "data-phase",
          "open",
        );
        await page.keyboard.press("ArrowRight");
        await expect(dialog.locator("[data-slot=ombra-slide][data-active=true]")).toHaveAttribute(
          "aria-label",
          /^2 of /,
        );
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        // Focus returns to the tile of the photo the viewer closed on.
        await expect(tiles.nth(1)).toBeFocused();

        if (errors.length > 0) throw new Error(`The page threw:\n${errors.join("\n")}`);

        log(`${browserType.name()}: opens, goes to the next photo, closes, focus returns`);
      } finally {
        await browser.close();
      }
    }
  } finally {
    if (child.pid !== undefined && !server.exited) process.kill(-child.pid, "SIGTERM");
  }
}
