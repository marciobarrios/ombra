/**
 * The Svelte projects of the install matrix. Each mirrors a pinned scaffold after
 * `shadcn-svelte init`, with exact versions, as `fixtures.ts` does for React. `layer-check.ts` checks them.
 */
import { shadcnTheme, strict, writer } from "./fixtures.ts";
import { vitePreview } from "./layer-fixture.ts";
import type { LayerFixture } from "./layer-fixture.ts";
import { PAGE_READY, smokeGalleryLabel } from "./smoke.ts";

/** The smoke gallery, then the docs' Svelte examples, which the page imports from `src/lib`. */
function page(lib: "$lib" | "#lib"): string {
  // `#lib/*` is a package.json import, which names a file with its extension.
  const photos = `${lib}/examples/photos${lib === "#lib" ? ".ts" : ""}`;

  return `<script lang="ts">
  import { onMount } from "svelte";
  import OmbraGallery from "${lib}/components/ombra/ombra-gallery.svelte";
  import Gallery from "${lib}/examples/gallery.svelte";
  import Layouts from "${lib}/examples/layouts.svelte";
  import Lightbox from "${lib}/examples/lightbox.svelte";
  import { photos } from "${photos}";

  onMount(() => document.documentElement.setAttribute("${PAGE_READY}", ""));
</script>

<main>
  <section aria-label="${smokeGalleryLabel}"><OmbraGallery items={photos} /></section>
  <Gallery />
  <Layouts />
  <Lightbox />
</main>
`;
}

/** `shadcn-svelte init --preset nova`, without the Geist font and the icons Ombra does not use. */
const shadcnPackages = {
  "@tailwindcss/vite": "4.3.5",
  cn: "0.5.2",
  "shadcn-svelte": "1.8.2",
  svelte: "5.63.0",
  "svelte-check": "4.8.1",
  "tailwind-variants": "4.2.0",
  tailwindcss: "4.3.5",
  "tw-animate-css": "1.5.0",
  typescript: "6.0.3",
  vite: "8.4.5",
} as const;

const shadcnCss = shadcnTheme.replace(
  '@import "tailwindcss";\n',
  '@import "tailwindcss";\n@import "tw-animate-css";\n@import "shadcn-svelte/tailwind.css";\n',
);

/** The `components.json` that `shadcn-svelte init` writes. */
function componentsJson(css: string, lib: "$lib" | "#lib") {
  return {
    $schema: "https://shadcn-svelte.com/schema.json",
    tailwind: { css, baseColor: "neutral" },
    aliases: {
      components: `${lib}/components`,
      utils: `${lib}/utils`,
      ui: `${lib}/components/ui`,
      hooks: `${lib}/hooks`,
      lib,
    },
    typescript: true,
    registry: "https://shadcn-svelte.com/registry",
    style: "nova",
    iconLibrary: "lucide",
    menuColor: "default",
    menuAccent: "subtle",
  };
}

/** create-vite 9.4.2's `svelte-ts` template, with Tailwind and the `$lib` alias of the docs' guide. */
const vite: LayerFixture = {
  label: "Vite + Svelte 5",
  source: "src",
  components: "src/lib/components",
  examples: "src/lib/examples",
  entry: "src/App.svelte",
  page: page("$lib"),
  assets: "public",
  write(dir) {
    const { text, json } = writer(dir);
    const paths = { $lib: ["./src/lib"], "$lib/*": ["./src/lib/*"] };

    json("package.json", {
      name: "ombra-svelte-vite",
      private: true,
      type: "module",
      devDependencies: {
        ...shadcnPackages,
        "@sveltejs/vite-plugin-svelte": "7.4.0",
        "@tsconfig/svelte": "5.0.9",
        "@types/node": "26.6.12",
      },
    });
    json("components.json", componentsJson("src/app.css", "$lib"));
    json("tsconfig.json", {
      files: [],
      references: [{ path: "./tsconfig.app.json" }],
      compilerOptions: { paths },
    });
    json("tsconfig.app.json", {
      extends: "@tsconfig/svelte/tsconfig.json",
      compilerOptions: {
        target: "es2023",
        module: "esnext",
        types: ["svelte", "vite/client"],
        allowArbitraryExtensions: true,
        noEmit: true,
        allowJs: true,
        checkJs: true,
        moduleDetection: "force",
        paths,
        ...strict,
      },
      include: ["src/**/*.ts", "src/**/*.js", "src/**/*.svelte"],
    });
    text("svelte.config.js", "export default {};\n");
    text(
      "vite.config.ts",
      `import path from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  resolve: { alias: { $lib: path.resolve(import.meta.dirname, "src/lib") } },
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
    text("src/app.css", shadcnCss);
    text(
      "src/main.ts",
      `import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";

export default mount(App, { target: document.getElementById("app")! });
`,
    );
  },
  commands: [
    ["npx", "svelte-check", "--tsconfig", "./tsconfig.app.json", "--fail-on-warnings"],
    // The oldest TypeScript and Svelte the docs list; the build and the smoke test run on them.
    [
      "npm",
      "install",
      "--no-audit",
      "--no-fund",
      "--save-dev",
      "--save-exact",
      "typescript@5.9.3",
      "svelte@5.57.0",
    ],
    ["npx", "svelte-check", "--tsconfig", "./tsconfig.app.json", "--fail-on-warnings"],
    ["npx", "vite", "build"],
  ],
  serve: vitePreview,
};

/** sv 1.12.1's `minimal` template with its Tailwind add-on: SvelteKit 3, which renders on a server. */
const kit: LayerFixture = {
  label: "SvelteKit 3",
  source: "src",
  components: "src/lib/components",
  examples: "src/lib/examples",
  entry: "src/routes/+page.svelte",
  page: page("#lib"),
  example: (source) => source.replaceAll("$lib/", "#lib/"),
  assets: "static",
  write(dir) {
    const { text, json } = writer(dir);

    json("package.json", {
      name: "ombra-sveltekit",
      private: true,
      type: "module",
      imports: { "#lib": "./src/lib/index.js", "#lib/*": "./src/lib/*" },
      devDependencies: {
        ...shadcnPackages,
        "@sveltejs/adapter-auto": "8.0.1",
        "@sveltejs/kit": "3.7.0",
        "@sveltejs/vite-plugin-svelte": "7.4.0",
      },
    });
    json("components.json", componentsJson("src/routes/layout.css", "#lib"));
    json("tsconfig.json", {
      extends: "$app/tsconfig",
      compilerOptions: { strict: true, ...strict },
      include: ["src", "vite.config.ts"],
    });
    text(
      "vite.config.ts",
      `import adapter from "@sveltejs/adapter-auto";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\\\]/).includes("node_modules") ? undefined : true,
      },
      adapter: adapter(),
    }),
  ],
});
`,
    );
    text(
      "src/app.html",
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
`,
    );
    text("src/lib/index.ts", "export {};\n");
    text("src/routes/layout.css", shadcnCss);
    text(
      "src/routes/+layout.svelte",
      `<script lang="ts">
  import "./layout.css";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

{@render children()}
`,
    );
  },
  commands: [
    ["npx", "svelte-kit", "sync"],
    ["npx", "svelte-check", "--tsconfig", "./tsconfig.json", "--fail-on-warnings"],
    ["npx", "vite", "build"],
  ],
  serve: vitePreview,
};

export const svelteFixtures = { "svelte-vite": vite, sveltekit: kit } as const;
