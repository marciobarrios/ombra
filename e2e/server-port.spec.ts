import { expect, test } from "@playwright/test";

import { serverPort, serverPortRange } from "./server-port";

test.describe("e2e server port", () => {
  test("derives the same port in the range from the same checkout", () => {
    const port = serverPort("/home/dev/ombra");

    expect(serverPort("/home/dev/ombra")).toBe(port);
    expect(port).toBeGreaterThanOrEqual(serverPortRange.min);
    expect(port).toBeLessThanOrEqual(serverPortRange.max);
  });

  test("takes E2E_PORT over the derived port and rejects a value that is not a port", () => {
    expect(serverPort("/home/dev/ombra", "3000")).toBe(3000);
    expect(serverPort("/home/dev/ombra", "")).toBe(serverPort("/home/dev/ombra"));
    expect(() => serverPort("/home/dev/ombra", "abc")).toThrow(/E2E_PORT/);
    expect(() => serverPort("/home/dev/ombra", "70000")).toThrow(/E2E_PORT/);
  });
});
