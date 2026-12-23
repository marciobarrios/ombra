import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Where the copied core files (`ombra-core` and `ombra-morph`) come from. The other items import
// `@useombra/core` from npm, so the copies must be the source of a version npm already has, not
// of whatever `main` holds: the newest release in the range the items declare, from its Git tag
// (DISTRIBUTION.md, Release process).

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const CORE_PACKAGE = "@useombra/core";

/** The items that hold the core's files instead of depending on the package. */
export const COPIED_CORE_ITEMS: readonly string[] = ["ombra-core", "ombra-morph"];

/**
 * `released` is what the site serves. `checkout` is this repo's own source, to check a core
 * change before its release.
 */
export type CoreSource = "released" | "checkout";

/** The one dependency on the core that the items declare, such as `@useombra/core@^0.1.0`. */
export function coreDependency(): string {
  // SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI.
  const registry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8")) as {
    items: { dependencies?: string[] }[];
  };

  const declared = new Set(
    registry.items
      .flatMap((item) => item.dependencies ?? [])
      .filter((dependency) => dependency.startsWith(`${CORE_PACKAGE}@`)),
  );

  const [dependency] = declared;

  // Two ranges could give a project two copies of the core, which would not share their state.
  if (dependency === undefined || declared.size > 1) {
    throw new Error(`Every item must declare the same ${CORE_PACKAGE} range in registry.json.`);
  }

  return dependency;
}

type Version = readonly [major: number, minor: number, patch: number];

function parseVersion(text: string): Version | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text);

  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined;
}

function compare(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** The newest of `versions` that a caret range such as `^0.1.0` allows. Prereleases never count. */
export function newestInRange(versions: readonly string[], range: string): string | undefined {
  const lowest = range.startsWith("^") ? parseVersion(range.slice(1)) : undefined;

  if (!lowest) throw new Error(`${range} is not a caret range such as ^0.1.0.`);

  // A caret holds everything up to the first number that is not zero.
  const fixed = lowest[0] > 0 ? 1 : lowest[1] > 0 ? 2 : 3;

  return versions
    .flatMap((text) => {
      const version = parseVersion(text);

      if (!version || compare(version, lowest) < 0) return [];

      return version.slice(0, fixed).every((part, i) => part === lowest[i])
        ? [{ text, version }]
        : [];
    })
    .toSorted((a, b) => compare(a.version, b.version))
    .at(-1)?.text;
}

export type CoreCheckout = {
  /** A folder laid out as this repo, with at least `registry.json` and `registry/core/src`. */
  dir: string;
  version: string;
  dispose: () => void;
};

function coreManifest(): { version: string; repository: { url: string } } {
  // SAFETY: the core's package.json is ours, and publishing needs both fields.
  return JSON.parse(readFileSync(path.join(root, "registry/core/package.json"), "utf8")) as {
    version: string;
    repository: { url: string };
  };
}

/** Checks out the core's source. For `released` that takes a small sparse clone from GitHub. */
export function checkOutCore(source: CoreSource): CoreCheckout {
  const manifest = coreManifest();

  if (source === "checkout") return { dir: root, version: manifest.version, dispose: () => {} };

  // Asks GitHub rather than the local clone: CI and Vercel check out without tags.
  const url = manifest.repository.url.replace(/^git\+/, "");
  const tags = `refs/tags/${CORE_PACKAGE}@`;

  const git = (args: readonly string[]) =>
    execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

  const range = coreDependency().slice(`${CORE_PACKAGE}@`.length);

  const versions = git(["ls-remote", "--refs", url, `${tags}*`])
    .split("\n")
    .flatMap((line) => line.split(tags)[1] ?? []);

  const version = newestInRange(versions, range);

  if (version === undefined) {
    throw new Error(`No ${CORE_PACKAGE} release in ${range}. Release the core before its layer.`);
  }

  const dir = mkdtempSync(path.join(tmpdir(), "ombra-core-release-"));
  const dispose = () => rmSync(dir, { recursive: true, force: true });

  try {
    const tag = `${CORE_PACKAGE}@${version}`;

    git([
      "-c",
      "advice.detachedHead=false",
      "clone",
      "--quiet",
      "--depth=1",
      "--filter=blob:none",
      "--sparse",
      `--branch=${tag}`,
      url,
      dir,
    ]);
    // Cone mode keeps the files at the root too, `registry.json` among them.
    git(["-C", dir, "sparse-checkout", "set", "registry/core/src"]);
  } catch (error) {
    dispose();
    throw error;
  }

  return { dir, version, dispose };
}
