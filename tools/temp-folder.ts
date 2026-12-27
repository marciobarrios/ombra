import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

// Where the install check and the registry build put their temporary projects. Linux often keeps
// `/tmp` in memory, and a consumer project is 100 to 400 MB, so projects left there by failed or
// stopped runs fill the memory and then fail every other program with ENOSPC. These go on disk, in
// a folder of Ombra's own, outside the repo because tools skip its ignored files. `TMPDIR` still
// chooses another place.

const parent = process.env.TMPDIR || path.join(homedir(), ".cache/ombra/tmp");

/** A failed check keeps its project to look at. A day later the next run removes it. */
const KEEP_MS = 24 * 60 * 60 * 1000;

const open = new Set<string>();

function removeOld(): void {
  // With `TMPDIR` set the folder is not ours alone, so nothing in it is ours to remove.
  if (process.env.TMPDIR) return;

  for (const name of readdirSync(parent)) {
    const dir = path.join(parent, name);
    const age = Date.now() - (statSync(dir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());

    if (age > KEEP_MS) rmSync(dir, { recursive: true, force: true });
  }
}

/** Makes an empty folder. Pass it to `removeTempFolder` when done. */
export function openTempFolder(prefix: string): string {
  if (open.size === 0) {
    mkdirSync(parent, { recursive: true });
    removeOld();
  }

  const dir = mkdtempSync(path.join(parent, prefix));

  open.add(dir);

  return dir;
}

export function removeTempFolder(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
  open.delete(dir);
}

/** Makes Ctrl+C and `timeout` remove the folders still open. For a script's own process only. */
export function removeTempFoldersWhenStopped(): void {
  for (const [signal, code] of [
    ["SIGINT", 130],
    ["SIGTERM", 143],
  ] as const) {
    process.once(signal, () => {
      for (const dir of open) rmSync(dir, { recursive: true, force: true });

      process.exit(code);
    });
  }
}
