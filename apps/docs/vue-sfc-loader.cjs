// Compiles a `.vue` file for the Vue bench (`/spike/vue`, MAR-772). Turbopack runs webpack loaders
// but not webpack plugins, so `vue-loader`, which needs its plugin, cannot run here. The bench's
// components have a `<script setup lang="ts">` and a template, and no `<style>`: Tailwind styles
// them. This inlines the compiled template into the script and hands the TypeScript to Turbopack.
const { createHash } = require("node:crypto");
const { existsSync, readFileSync } = require("node:fs");
const { compileScript, parse, registerTS } = require("@vue/compiler-sfc");

// Props typed with an imported type need TypeScript to find it. TypeScript 7.0 has no API for
// that, so this takes the TypeScript 6 the Vue layer type-checks with.
registerTS(() =>
  require(require.resolve("typescript", { paths: [`${__dirname}/../../registry/vue`] })),
);

/** @this {{ resourcePath: string, mode?: string }} */
module.exports = function vueSfcLoader(source) {
  const filename = this.resourcePath;
  const { descriptor, errors } = parse(source, { filename });

  if (errors.length > 0) throw errors[0];

  if (!descriptor.scriptSetup) throw new Error(`${filename} needs a <script setup lang="ts">.`);

  if (descriptor.styles.length > 0) throw new Error(`${filename}: style it with Tailwind classes.`);

  const id = createHash("sha256").update(filename).digest("hex").slice(0, 8);

  const { content } = compileScript(descriptor, {
    id,
    inlineTemplate: true,
    isProd: process.env.NODE_ENV === "production",
    // Props typed from another file are read from disk.
    fs: { fileExists: existsSync, readFile: (file) => readFileSync(file, "utf8") },
  });

  return content;
};
