import { expect, test } from "@playwright/test";

import { lazyModule } from "../src/lazy-module";

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The zoom and pull gestures load on first use (MAR-600), so a bind can wait on its module.
test.describe("lazy module", () => {
  test("binds when the module loads, then at once, and undoes each bind once", async () => {
    const log: string[] = [];
    const lazy = lazyModule(async () => "engine");

    const setup = (name: string) => (loaded: string) => {
      log.push(`${name} ${loaded}`);

      return () => log.push(`${name} undone`);
    };

    const undoFirst = lazy.use(setup("first"));

    expect(lazy.loaded()).toBeNull();
    expect(log).toEqual([]);

    await flush();
    expect(lazy.loaded()).toBe("engine");
    lazy.use(setup("second"));
    expect(log).toEqual(["first engine", "second engine"]);

    undoFirst();
    undoFirst();
    expect(log).toEqual(["first engine", "second engine", "first undone"]);
  });

  test("a bind undone before the module loads never runs", async () => {
    let ran = false;
    const lazy = lazyModule(async () => "engine");

    lazy.use(() => {
      ran = true;

      return () => undefined;
    })();

    await flush();
    expect(ran).toBe(false);
  });

  test("loads once, and tries again after a failed load", async () => {
    let calls = 0;

    const lazy = lazyModule(async () => {
      calls += 1;

      if (calls === 1) throw new Error("offline");

      return "engine";
    });

    await expect(lazy.load()).rejects.toThrow("offline");
    await flush();
    expect(await Promise.all([lazy.load(), lazy.load()])).toEqual(["engine", "engine"]);
    expect(calls).toBe(2);
  });
});
