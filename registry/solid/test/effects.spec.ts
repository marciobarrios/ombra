import { expect, test } from "@playwright/test";
import { build } from "esbuild";

// The core's contracts need each part's effects to run before its ancestors' (viewer.ts).

/** Solid as a browser gets it. Node resolves `solid-js` to its server build, which runs no effects. */
async function loadInBrowserBuild() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        export { createPartEffects } from "./src/effects.ts";
        export { createMemo, createRoot, createSignal, flush } from "solid-js";
      `,
      resolveDir: `${import.meta.dirname}/..`,
    },
    bundle: true,
    conditions: ["browser"],
    format: "esm",
    write: false,
  });

  const code = Buffer.from(outputFiles[0].contents).toString("base64");

  const loaded: typeof import("solid-js") & typeof import("../src/effects.ts") = await import(
    `data:text/javascript;base64,${code}`
  );

  return loaded;
}

async function mountParts() {
  const { createMemo, createPartEffects, createRoot, createSignal, flush } =
    await loadInBrowserBuild();

  const log: string[] = [];
  const [value, setValue] = createSignal(0);
  const [shown, setShown] = createSignal(true);

  const dispose = createRoot((stop) => {
    const effect = createPartEffects();

    const track = (name: string, depth: number) => {
      effect(
        depth,
        () => [value()],
        () => {
          log.push(name);

          return () => log.push(`${name} cleanup`);
        },
      );
    };

    track("root", 0);
    track("parent", 1);

    createMemo(() => {
      if (!shown()) return;

      track("child first", 2);
      track("child second", 2);
    });

    return stop;
  });

  /** What ran since the last call, once `change` has rendered. */
  const ran = (change?: () => void) => {
    flush(() => change?.());

    return log.splice(0);
  };

  return { dispose, setShown, setValue, ran };
}

test("runs a part's effects before its ancestors', each part's in order", async () => {
  const { setValue, ran } = await mountParts();

  expect(ran()).toEqual(["child first", "child second", "parent", "root"]);

  expect(ran(() => setValue(1))).toEqual([
    "child first cleanup",
    "child first",
    "child second cleanup",
    "child second",
    "parent cleanup",
    "parent",
    "root cleanup",
    "root",
  ]);
});

test("runs an effect again only for a change to its deps", async () => {
  const { setValue, ran } = await mountParts();

  ran();

  // Back to the same value before the render.
  const thereAndBack = () => {
    setValue(1);
    setValue(0);
  };

  expect(ran(thereAndBack)).toEqual([]);
});

test("cleans up once as a part unmounts, and never runs it again", async () => {
  const { dispose, setShown, setValue, ran } = await mountParts();

  ran();

  expect(ran(() => setShown(false)).sort()).toEqual([
    "child first cleanup",
    "child second cleanup",
  ]);
  expect(ran(() => setValue(1))).toEqual(["parent cleanup", "parent", "root cleanup", "root"]);

  dispose();

  expect(ran().sort()).toEqual(["parent cleanup", "root cleanup"]);
});
