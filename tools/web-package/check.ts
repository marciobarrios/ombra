/**
 * Packs `@useombra/web` the way a release does and checks the tarball in a fresh project, next to a
 * tarball of this checkout's core: the elements typecheck by their tag names and load in Node (see
 * `consumer.ts`), the CDN file needs nothing else, and both stylesheets hold every class the masonry
 * builds. It needs the network.
 *
 * Usage: `pnpm web:check [folder]`. With a folder, the tarball stays there; the release job
 * publishes that one.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { checkConsumer, inConsumer, pack } from "../core-package/consumer.ts";
import { compileTailwind } from "./styles.ts";

// Each fails to compile when a tag or an event loses its type.
const USAGE = `
const gallery = document.createElement("ombra-gallery");

gallery.items = [
  { id: "a", alt: "", caption: "", frame: "1", src: "", thumbSrc: "", srcSet: "" },
];
gallery.addEventListener("ombra-active-id-change", ({ detail }) => detail.itemId.trim());
document.querySelector("ombra-album")?.photos.map(({ id }) => id);
`;

/** The digit classes, as CSS writes their declarations: `--ombra-ratio-tens: 1`. */
function digitsIn(css: string): number {
  return new Set(css.match(/--ombra-(?:ratio|masonry-(?:narrow|wide)-top)-[a-z]+:\s*[1-9]\b/g))
    .size;
}

await inConsumer(async (consumer) => {
  const core = pack("core", consumer);
  const web = pack("web", path.resolve(process.argv[2] ?? consumer));

  checkConsumer({
    consumer,
    packages: [core, web],
    devDependencies: { tailwindcss: "4.3.5" },
    modules: [web.name],
    usage: USAGE,
  });

  const dist = path.join(consumer, "node_modules", web.name, "dist");
  const read = (file: string) => readFileSync(path.join(dist, file), "utf8");
  const cdn = read("cdn/ombra.js");

  assert.doesNotMatch(cdn, /\bfrom\s*"|\bimport\s*[("]/, "the CDN file imports another one");
  assert.match(cdn, new RegExp(`^/\\*! ${web.name} ${web.version}\\.`));
  console.log("✔ the CDN file stands on its own");

  const withTailwind = await compileTailwind(
    `@import "tailwindcss";\n@import "${web.name}/tailwind.css";`,
    consumer,
  );

  for (const [name, css] of [
    ["ombra.css", read("ombra.css")],
    ["tailwind.css", withTailwind],
  ] as const) {
    assert.equal(digitsIn(css), 171, `${name} misses classes of the masonry`);
    assert.match(css, /\.touch-manipulation/, `${name} misses classes of the parts`);
    assert.match(css, /ombra-sheet/, `${name} misses the global styles`);
  }

  // Not the at-rules, but a class can have an `@` too: `.\@container`.
  const selectors = [...read("ombra.css").matchAll(/(?<=[{};])[^{};@][^{};]*(?=\{)/g)].map(String);

  // A `group` ancestor needs no scope: the class after it has one.
  const global = selectors.filter((selector) =>
    /\.(?:\\.|[\w-])+(?![\w\\-]|:where\(\[data-slot)/.test(
      selector.replaceAll(/:where\(\.group[^)]*\)/g, ""),
    ),
  );

  assert.deepEqual(global, [], "ombra.css has classes that reach the rest of the page");

  console.log("✔ both stylesheets hold the elements' classes");
});
