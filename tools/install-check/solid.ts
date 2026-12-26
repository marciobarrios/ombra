/**
 * The Solid project of the install matrix. It mirrors a pinned scaffold set up as the docs' guide
 * says, with exact versions, as `fixtures.ts` does for React. `layer-check.ts` checks it.
 */
import { strict, writer } from "./fixtures.ts";
import { vitePreview } from "./layer-fixture.ts";
import type { LayerFixture } from "./layer-fixture.ts";
import { PAGE_READY, smokeGalleryLabel } from "./smoke.ts";

/** The smoke gallery, then the docs' Solid examples. */
const page = `import { onSettled } from "solid-js";

import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import { Gallery } from "@/examples/gallery";
import { Layouts } from "@/examples/layouts";
import { Lightbox } from "@/examples/lightbox";
import { photos } from "@/examples/photos";

export default function App() {
  onSettled(() => document.documentElement.setAttribute("${PAGE_READY}", ""));

  return (
    <main>
      <section aria-label="${smokeGalleryLabel}">
        <OmbraGallery items={photos} />
      </section>
      <Gallery />
      <Layouts />
      <Lightbox />
    </main>
  );
}
`;

/** create-vite 9.4.2's `solid-ts` template, with Tailwind, the `@` alias and `components.json`. */
const vite: LayerFixture = {
  label: "Vite + Solid 2",
  source: "src",
  components: "src/components",
  examples: "src/examples",
  entry: "src/App.tsx",
  page,
  assets: "public",
  write(dir) {
    const { text, json } = writer(dir);
    const paths = { "@/*": ["./src/*"] };

    json("package.json", {
      name: "ombra-solid-vite",
      private: true,
      type: "module",
      dependencies: { "@solidjs/web": "2.0.6", "solid-js": "2.0.6" },
      devDependencies: {
        "@solidjs/vite-plugin": "3.0.1",
        "@tailwindcss/vite": "4.3.5",
        "@types/node": "26.6.12",
        tailwindcss: "4.3.5",
        typescript: "7.1.2",
        vite: "8.4.5",
      },
    });
    // The docs' guide gives this file. `shadcn init` would install React packages.
    json("components.json", {
      $schema: "https://ui.shadcn.com/schema.json",
      style: "base-nova",
      rsc: false,
      tsx: true,
      tailwind: { config: "", css: "src/index.css", baseColor: "neutral", cssVariables: true },
      aliases: { components: "@/components", utils: "@/lib/utils" },
    });
    json("tsconfig.json", {
      files: [],
      references: [{ path: "./tsconfig.app.json" }],
      compilerOptions: { paths },
    });
    json("tsconfig.app.json", {
      compilerOptions: {
        tsBuildInfoFile: "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
        target: "es2023",
        module: "esnext",
        // From TypeScript 6 on, `DOM` includes `DOM.Iterable`.
        lib: ["ES2023", "DOM", "DOM.Iterable"],
        types: ["vite/client"],
        allowArbitraryExtensions: true,
        skipLibCheck: true,
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        moduleDetection: "force",
        noEmit: true,
        jsx: "preserve",
        jsxImportSource: "@solidjs/web",
        noUnusedLocals: true,
        noUnusedParameters: true,
        erasableSyntaxOnly: true,
        noFallthroughCasesInSwitch: true,
        paths,
        // The default from TypeScript 6 on.
        strict: true,
        ...strict,
      },
      include: ["src"],
    });
    text(
      "vite.config.ts",
      `import path from "node:path";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), solid()],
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
    <div id="root"></div>
    <script type="module" src="/src/index.tsx"></script>
  </body>
</html>
`,
    );
    text(
      "src/index.css",
      `@import "tailwindcss";

@theme {
  --color-background: #fff;
  --color-foreground: #000;
}
`,
    );
    text(
      "src/index.tsx",
      `/* @refresh reload */
import { render } from "@solidjs/web";
import "./index.css";
import App from "./App.tsx";

render(() => <App />, document.getElementById("root")!);
`,
    );
  },
  commands: [
    ["npx", "tsc", "-b"],
    // The oldest TypeScript and Solid the docs list; the build and the smoke test run on them.
    [
      "npm",
      "install",
      "--no-audit",
      "--no-fund",
      "--save-exact",
      "typescript@5.9.3",
      "solid-js@2.0.0",
      "@solidjs/web@2.0.0",
    ],
    ["npx", "tsc", "-b", "--force"],
    ["npx", "vite", "build"],
  ],
  serve: vitePreview,
};

export const solidFixtures = { "solid-vite": vite } as const;
