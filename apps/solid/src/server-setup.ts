// A warning or an error of a server render reaches only the server's log, and the page can still
// arrive whole. This stops the server too, so the browser test fails (`e2e/ombra-root.spec.ts`).
for (const level of ["warn", "error"] as const) {
  const log = console[level];

  console[level] = (...values: Parameters<typeof log>) => {
    log(...values);
    process.exit(1);
  };
}
