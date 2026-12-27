import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gzipSync } from "node:zlib";

import { buildWebPackage } from "../web-package/build.ts";
import { assertWithinBudget, isBannedSpecifier, measureCore } from "./core-size.ts";
import {
  ANIMATED_PROPERTY_NAMES,
  CHROMIUM_FRAME_CEILING_MS,
  CORE_ALONE_GZIP_MEASURED_BYTES,
  CORE_GZIP_LIMIT_BYTES,
  CORE_GZIP_MEASURED_BYTES,
  CORE_GZIP_TOTAL_MEASURED_BYTES,
  INP_LIMIT_MS,
  IPHONE_FRAME_LIMIT_MS,
  REACT_LAYER_GZIP_MEASURED_BYTES,
  SOLID_LAYER_GZIP_MEASURED_BYTES,
  SVELTE_LAYER_GZIP_MEASURED_BYTES,
  VUE_LAYER_GZIP_MEASURED_BYTES,
  WEB_CDN_GZIP_MEASURED_BYTES,
  WEB_LAYER_GZIP_MEASURED_BYTES,
  WEB_STYLESHEET_GZIP_MEASURED_BYTES,
} from "./limits.ts";

const within: Parameters<typeof assertWithinBudget>[0] = {
  gzipBytes: 1,
  minifiedBytes: 1,
  totalGzipBytes: 1,
  coreGzipBytes: 1,
  reactGzipBytes: 1,
  svelteGzipBytes: 1,
  vueGzipBytes: 1,
  solidGzipBytes: 1,
  webGzipBytes: 1,
  eagerLazyFiles: [],
  limitBytes: CORE_GZIP_LIMIT_BYTES,
  banned: [],
};

test("fails when the gzipped core exceeds the limit", () => {
  assert.throws(
    () => assertWithinBudget({ ...within, gzipBytes: CORE_GZIP_LIMIT_BYTES + 1 }),
    /over the/,
  );
});

test("fails when the core imports an animation library", () => {
  assert.throws(() => assertWithinBudget({ ...within, banned: ["motion"] }), /motion/);
});

test("fails when a first-use file lands in the up-front chunks", () => {
  assert.throws(
    () => assertWithinBudget({ ...within, eagerLazyFiles: ["zoom-engine.ts"] }),
    /zoom-engine\.ts/,
  );
});

test("accepts a bundle on the limit with no animation library", () => {
  assert.doesNotThrow(() => assertWithinBudget({ ...within, gzipBytes: CORE_GZIP_LIMIT_BYTES }));
});

test("flags animation libraries and not the morph helpers", () => {
  assert.equal(isBannedSpecifier("motion"), true);
  assert.equal(isBannedSpecifier("motion/react"), true);
  assert.equal(isBannedSpecifier("framer-motion"), true);
  assert.equal(isBannedSpecifier("@react-spring/web"), true);
  assert.equal(isBannedSpecifier("./morph.ts"), false);
  assert.equal(isBannedSpecifier("./use-reduced-motion.ts"), false);
});

test("the gallery and album bundle stays inside the gzip budget and loads zoom and pull on first use", async () => {
  const measurement = await measureCore();

  assert.ok(
    measurement.gzipBytes > 12 * 1024,
    "the bundle should be larger than the retired 12 KB proposal",
  );
  assert.equal(measurement.gzipBytes, CORE_GZIP_MEASURED_BYTES);
  assert.equal(measurement.totalGzipBytes, CORE_GZIP_TOTAL_MEASURED_BYTES);
  assert.equal(measurement.coreGzipBytes, CORE_ALONE_GZIP_MEASURED_BYTES);
  assert.equal(measurement.reactGzipBytes, REACT_LAYER_GZIP_MEASURED_BYTES);
  assert.equal(measurement.svelteGzipBytes, SVELTE_LAYER_GZIP_MEASURED_BYTES);
  assert.equal(measurement.vueGzipBytes, VUE_LAYER_GZIP_MEASURED_BYTES);
  assert.equal(measurement.solidGzipBytes, SOLID_LAYER_GZIP_MEASURED_BYTES);
  assert.equal(measurement.webGzipBytes, WEB_LAYER_GZIP_MEASURED_BYTES);
  assert.deepEqual(measurement.eagerLazyFiles, []);
  assertWithinBudget(measurement);
});

test("the CDN build of the custom elements keeps its size", async () => {
  await buildWebPackage();

  const gzipOf = (file: string) => {
    const code = readFileSync(new URL(`../../registry/web/dist/${file}`, import.meta.url), "utf8");

    // A release changes the version in the banner, and with it the size.
    return gzipSync(code.replace(/^\/\*! @useombra\/web .*\n/, ""), { level: 9 }).length;
  };

  assert.equal(gzipOf("cdn/ombra.js"), WEB_CDN_GZIP_MEASURED_BYTES);
  assert.equal(gzipOf("ombra.css"), WEB_STYLESHEET_GZIP_MEASURED_BYTES);
});

test("the docs quote the enforced ceilings", () => {
  const page = readFileSync(
    new URL("../../apps/docs/app/performance/page.tsx", import.meta.url),
    "utf8",
  );

  const report = readFileSync(new URL("../../PERFORMANCE.md", import.meta.url), "utf8");
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const frames = readFileSync(new URL("../../e2e/frame-budget.spec.ts", import.meta.url), "utf8");

  const phrases = [
    `${CORE_GZIP_LIMIT_BYTES / 1024} KB`,
    `${CORE_GZIP_MEASURED_BYTES.toLocaleString("en-US")} bytes`,
    `${CORE_GZIP_TOTAL_MEASURED_BYTES.toLocaleString("en-US")} bytes`,
    `${CORE_ALONE_GZIP_MEASURED_BYTES.toLocaleString("en-US")} bytes`,
    `${REACT_LAYER_GZIP_MEASURED_BYTES.toLocaleString("en-US")} bytes`,
    SVELTE_LAYER_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    VUE_LAYER_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    SOLID_LAYER_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    WEB_LAYER_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    WEB_CDN_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    WEB_STYLESHEET_GZIP_MEASURED_BYTES.toLocaleString("en-US"),
    `${IPHONE_FRAME_LIMIT_MS} ms`,
    `${CHROMIUM_FRAME_CEILING_MS} ms`,
    `${INP_LIMIT_MS} ms`,
    "--ombra-pull-live",
  ];

  for (const source of [page, report]) {
    for (const phrase of phrases) assert.match(source, new RegExp(escapeRegExp(phrase)));
  }

  assert.match(readme, /pnpm budget/);
  assert.match(readme, /PERFORMANCE\.md/);

  assert.match(frames, /CHROMIUM_FRAME_CEILING_MS/);
  assert.match(frames, /INP_LIMIT_MS/);
  assert.match(frames, /ANIMATED_PROPERTY_NAMES/);
  assert.ok(ANIMATED_PROPERTY_NAMES.includes("transform"));
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
