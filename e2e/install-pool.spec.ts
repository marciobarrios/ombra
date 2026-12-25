import { expect, test } from "@playwright/test";

import { parseShard, runPool, shardOf } from "../tools/install-check/pool";

test.describe("install check pool", () => {
  test("the shards together run every check exactly once", () => {
    const checks = Array.from({ length: 43 }, (_, check) => check);
    const parts = ["1/3", "2/3", "3/3"].map((text) => shardOf(checks, parseShard(text)));

    expect(parts.flat().toSorted((a, b) => a - b)).toEqual(checks);
    expect(shardOf(checks, parseShard("1/1"))).toEqual(checks);

    for (const text of ["0/3", "4/3", "1", "a/b", "1/0"]) {
      expect(() => parseShard(text)).toThrow(/--shard/);
    }
  });

  test("runs every check, never more than the limit at once", async () => {
    let running = 0;
    let most = 0;
    let done = 0;

    const check = async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setImmediate(resolve));
      running -= 1;
      done += 1;
    };

    await runPool(
      Array.from({ length: 10 }, () => check),
      4,
    );

    expect(done).toBe(10);
    expect(most).toBe(4);
  });

  test("a failed check fails the run and starts no more", async () => {
    const started: number[] = [];

    const checks = [0, 1, 2].map((check) => async () => {
      started.push(check);

      if (check === 1) throw new Error("ombra-album failed");
    });

    await expect(runPool(checks, 1)).rejects.toThrow("ombra-album failed");
    expect(started).toEqual([0, 1]);
  });
});
