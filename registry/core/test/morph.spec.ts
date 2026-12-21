import { expect, test } from "@playwright/test";

import { afterUpdate, runViewTransition } from "../src/morph";

// A view transition's update shows the new state at once in React (`flushSync`) and after a
// promise in Vue (`nextTick`) and Svelte (`tick`), MAR-297.
test.describe("DOM update", () => {
  test("a synchronous update runs what follows before it returns", () => {
    const log: string[] = [];

    const pending = afterUpdate(
      () => void log.push("update"),
      () => log.push("name the hero"),
    );

    expect(pending).toBeUndefined();
    expect(log).toEqual(["update", "name the hero"]);
  });

  test("an asynchronous update runs what follows once the DOM shows it", async () => {
    const log: string[] = [];

    const pending = afterUpdate(
      async () => {
        await Promise.resolve();
        log.push("update");
      },
      () => log.push("name the hero"),
    );

    expect(log).toEqual([]);
    await pending;
    expect(log).toEqual(["update", "name the hero"]);
  });

  test("the update still runs without the View Transition API", () => {
    let updated = false;

    const transition = runViewTransition(() => {
      updated = true;
    });

    expect(transition).toBeNull();
    expect(updated).toBe(true);
  });
});
