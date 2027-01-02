/** What the React install check and the other layers' share: running commands and comparing a project. */
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Runs a command and resolves with its output: stdout and stderr, or stdout alone. */
export function run(
  command: string,
  args: readonly string[],
  cwd: string,
  { stdoutOnly = false } = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, CI: "1", NO_COLOR: "1" } });
    let output = "";
    let all = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk;
      all += chunk;
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (!stdoutOnly) output += chunk;
      all += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}\n${all}`));
    });
  });
}

/** Every file under the consumer's source folder and its package.json, by path, with its contents. */
export function snapshot(dir: string, source = "src"): Map<string, string> {
  const files = readdirSync(path.join(dir, source), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));

  return new Map(
    [...files, "package.json"].map((file) => [file, readFileSync(path.join(dir, file), "utf8")]),
  );
}

/** The files a second `add` of the same item created, removed or changed. */
export function changedFiles(before: Map<string, string>, after: Map<string, string>): string[] {
  const paths = new Set([...before.keys(), ...after.keys()]);

  return [...paths].filter((file) => before.get(file) !== after.get(file)).toSorted();
}
