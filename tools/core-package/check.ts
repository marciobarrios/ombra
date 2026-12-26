/**
 * Packs `@useombra/core` the way a release does and checks the tarball in a fresh project: every
 * module in `exports` typechecks, the declarations themselves included, and loads in Node (see
 * `consumer.ts`). It needs the network.
 *
 * Usage: `pnpm core:check [folder]`. With a folder, the tarball stays there; the release job
 * publishes that one.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkConsumer, inConsumer, pack } from "./consumer.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// SAFETY: the core's package.json is ours, and the unit project checks these fields.
const manifest = JSON.parse(
  readFileSync(path.join(root, "registry/core/package.json"), "utf8"),
) as {
  exports: Record<string, string>;
};

await inConsumer((consumer) => {
  const core = pack("core", path.resolve(process.argv[2] ?? consumer));

  checkConsumer({
    consumer,
    packages: [core],
    modules: Object.keys(manifest.exports).map((subpath) => path.posix.join(core.name, subpath)),
  });
});
