import { createHash } from "node:crypto";

// Ports the e2e server may take. They sit above `next start`'s default 3000 and below
// portless, which hands dev servers ports from 4000 to 4999.
export const serverPortRange = { min: 3100, max: 3999 };

// The port Playwright serves this checkout's production build on. It comes from the checkout's
// path, so each worktree gets its own port and two worktrees can run the suite at the same time.
// `override` is the `E2E_PORT` environment variable, for the rare clash between two paths.
export function serverPort(checkoutPath: string, override?: string): number {
  if (override !== undefined && override !== "") {
    const port = Number(override);

    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
      throw new Error(`E2E_PORT must be a port number from 1 to 65535, not "${override}".`);
    }

    return port;
  }

  const digest = createHash("sha256").update(checkoutPath).digest();
  const span = serverPortRange.max - serverPortRange.min + 1;

  return serverPortRange.min + (digest.readUInt32BE(0) % span);
}

/** The port of the SvelteKit app (`apps/sveltekit`), above portless's range. */
export function svelteKitPort(docsPort: number): number {
  return docsPort + 2000;
}

/** The port of the Nuxt app (`apps/nuxt`). Browsers refuse a few ports from 6000 to 6999. */
export function nuxtPort(docsPort: number): number {
  return docsPort + 4000;
}

/** The port of the Solid app (`apps/solid`). */
export function solidPort(docsPort: number): number {
  return docsPort + 6000;
}
