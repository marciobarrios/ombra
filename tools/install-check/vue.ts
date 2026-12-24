/**
 * The Vue projects of the install matrix. Each mirrors a pinned scaffold after `shadcn-vue init`,
 * with exact versions, as `fixtures.ts` does for React. `layer-check.ts` checks them.
 */
import { shadcnTheme, strict, writer } from "./fixtures.ts";
import { vitePreview } from "./layer-fixture.ts";
import type { LayerFixture } from "./layer-fixture.ts";
import { PAGE_READY, smokeGalleryLabel } from "./smoke.ts";

/** The smoke gallery, then the docs' Vue examples. Nuxt imports a project's components by itself. */
function page({ autoImport }: { autoImport: boolean }): string {
  const imports = autoImport
    ? ""
    : `import { onMounted } from "vue";

import OmbraGallery from "@/components/ombra/ombra-gallery.vue";
`;

  return `<script setup lang="ts">
${imports}import Gallery from "@/examples/gallery.vue";
import Layouts from "@/examples/layouts.vue";
import Lightbox from "@/examples/lightbox.vue";
import { photos } from "@/examples/photos";

onMounted(() => document.documentElement.setAttribute("${PAGE_READY}", ""));
</script>

<template>
  <main>
    <section aria-label="${smokeGalleryLabel}"><OmbraGallery :items="photos" /></section>
    <Gallery />
    <Layouts />
    <Lightbox />
  </main>
</template>
`;
}

/** `shadcn-vue init --defaults`, without the packages Ombra does not use. */
const shadcnPackages = {
  "@tailwindcss/vite": "4.3.5",
  cn: "0.5.2",
  "shadcn-vue": "2.9.0",
  tailwindcss: "4.3.5",
  "tw-animate-css": "1.5.0",
  typescript: "6.0.3",
  vue: "3.5.48",
  "vue-tsc": "3.4.4",
} as const;

const shadcnCss = shadcnTheme.replace(
  '@import "tailwindcss";\n',
  '@import "tailwindcss";\n@import "tw-animate-css";\n@import "shadcn-vue/tailwind.css";\n',
);

/** The `components.json` that `shadcn-vue init` writes. */
function componentsJson(css: string) {
  return {
    $schema: "https://shadcn-vue.com/schema.json",
    style: "reka-nova",
    font: "geist-sans",
    typescript: true,
    tailwind: { config: "", css, baseColor: "neutral", cssVariables: true, prefix: "" },
    iconLibrary: "lucide",
    rtl: false,
    pointer: false,
    aliases: {
      components: "@/components",
      utils: "@/lib/utils",
      ui: "@/components/ui",
      lib: "@/lib",
      composables: "@/composables",
    },
    menuColor: "default",
    menuAccent: "subtle",
    registries: {},
  };
}

/** create-vite 9.4.2's `vue-ts` template, with Tailwind and the `@` alias of the docs' guide. */
const vite: LayerFixture = {
  label: "Vite + Vue 3",
  source: "src",
  components: "src/components",
  examples: "src/examples",
  entry: "src/App.vue",
  page: page({ autoImport: false }),
  assets: "public",
  write(dir) {
    const { text, json } = writer(dir);
    const paths = { "@/*": ["./src/*"] };

    json("package.json", {
      name: "ombra-vue-vite",
      private: true,
      type: "module",
      devDependencies: {
        ...shadcnPackages,
        "@types/node": "26.6.12",
        "@vitejs/plugin-vue": "6.1.2",
        "@vue/tsconfig": "0.9.1",
        vite: "8.4.5",
      },
    });
    json("components.json", componentsJson("src/style.css"));
    json("tsconfig.json", {
      files: [],
      references: [{ path: "./tsconfig.app.json" }],
      compilerOptions: { paths },
    });
    json("tsconfig.app.json", {
      extends: "@vue/tsconfig/tsconfig.dom.json",
      compilerOptions: {
        tsBuildInfoFile: "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
        types: ["vite/client"],
        allowArbitraryExtensions: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        erasableSyntaxOnly: true,
        noFallthroughCasesInSwitch: true,
        paths,
        ...strict,
      },
      include: ["src/**/*.ts", "src/**/*.tsx", "src/**/*.vue"],
    });
    text(
      "vite.config.ts",
      `import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), vue()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
});
`,
    );
    text(
      "index.html",
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ombra</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`,
    );
    text("src/style.css", shadcnCss);
    text(
      "src/main.ts",
      `import { createApp } from "vue";
import "./style.css";
import App from "./App.vue";

createApp(App).mount("#app");
`,
    );
  },
  commands: [
    ["npx", "vue-tsc", "-b"],
    // The oldest TypeScript and Vue the docs list; the build and the smoke test run on them.
    [
      "npm",
      "install",
      "--no-audit",
      "--no-fund",
      "--save-dev",
      "--save-exact",
      "typescript@5.9.3",
      "vue@3.5.0",
    ],
    // Vue's own types of that age reject `undefined` for an attribute under this option.
    [
      "npx",
      "vue-tsc",
      "-p",
      "./tsconfig.app.json",
      "--noEmit",
      "--exactOptionalPropertyTypes",
      "false",
    ],
    ["npx", "vite", "build"],
  ],
  serve: vitePreview,
};

/** nuxi's `minimal` template, Nuxt 4, with Tailwind as the docs' guide adds it. It renders on a server. */
const nuxt: LayerFixture = {
  label: "Nuxt 4",
  source: "app",
  components: "app/components",
  examples: "app/examples",
  entry: "app/app.vue",
  page: page({ autoImport: true }),
  assets: "public",
  write(dir) {
    const { text, json } = writer(dir);

    json("package.json", {
      name: "ombra-nuxt",
      private: true,
      type: "module",
      // From the template. It writes the tsconfig files shadcn-vue reads the `@` alias from.
      scripts: { postinstall: "nuxt prepare" },
      dependencies: { nuxt: "4.7.1", "vue-router": "5.7.6" },
      devDependencies: shadcnPackages,
    });
    json("components.json", componentsJson("app/assets/css/tailwind.css"));
    json("tsconfig.json", {
      files: [],
      references: ["app", "server", "shared", "node"].map((name) => ({
        path: `./.nuxt/tsconfig.${name}.json`,
      })),
    });
    text(
      "nuxt.config.ts",
      `import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  telemetry: false,
  css: ["~/assets/css/tailwind.css"],
  vite: { plugins: [tailwindcss()] },
  typescript: { tsConfig: { compilerOptions: ${JSON.stringify(strict)} } },
});
`,
    );
    text("app/assets/css/tailwind.css", shadcnCss);
  },
  commands: [
    ["npx", "nuxt", "prepare"],
    ["npx", "vue-tsc", "-b"],
    ["npx", "nuxt", "build"],
  ],
  serve: (port) => ["env", "HOST=127.0.0.1", `PORT=${port}`, "node", ".output/server/index.mjs"],
};

export const vueFixtures = { "vue-vite": vite, nuxt } as const;
