import { expect, test } from "@playwright/test";

import { serverPort, serverPortRange } from "./server-port";

test.describe("e2e server port", () => {
  test("gives each checkout a stable port of its own in the range", () => {
    const main = serverPort("/home/dev/ombra");
    const worktree = serverPort("/home/dev/.t3/worktrees/ombra/t3-1234");

    expect(serverPort("/home/dev/ombra")).toBe(main);
    expect(worktree).not.toBe(main);

    for (const port of [main, worktree]) {
      expect(port).toBeGreaterThanOrEqual(serverPortRange.min);
      expect(port).toBeLessThanOrEqual(serverPortRange.max);
    }
  });

  test("takes E2E_PORT over the derived port and rejects a value that is not a port", () => {
    expect(serverPort("/home/dev/ombra", "3000")).toBe(3000);
    expect(serverPort("/home/dev/ombra", "")).toBe(serverPort("/home/dev/ombra"));
    expect(() => serverPort("/home/dev/ombra", "abc")).toThrow(/E2E_PORT/);
    expect(() => serverPort("/home/dev/ombra", "70000")).toThrow(/E2E_PORT/);
  });
});
