/**
 * The Svelte half of the install matrix. Each project mirrors a pinned scaffold after
 * `shadcn-svelte init`, with exact versions, as `fixtures.ts` does for React. The check adds the
 * recipes and layouts (their dependencies bring every other item), renders them with the docs'
 * Svelte examples, runs `svelte-check` and the production build, then the browser smoke test.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { svelteRegistry } from "../registry/svelte.ts";
import { npmInstall, shadcnTheme, strict, writer } from "./fixtures.ts";
import { changedFiles, run, snapshot } from "./project.ts";
import { smokeGalleryLabel, smokeTest, SVELTE_READY } from "./smoke.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const shadcnSvelte = path.join(root, "node_modules/.bin/shadcn-svelte");

type SvelteFixture = {
  label: string;
  /** The alias of `src/lib`: `$lib`, or `#lib` in a SvelteKit 3 project. */
  lib: "$lib" | "#lib";
  /** The page that renders the galleries. */
  entry: string;
  /** The folder the site serves files from. */
  assets: string;
  write: (dir: string) => void;
  /** Typecheck, then production build. */
  commands: readonly (readonly string[])[];
};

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
function componentsJson(css: string, lib: SvelteFixture["lib"]) {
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
const vite: SvelteFixture = {
  label: "Vite + Svelte 5",
  lib: "$lib",
  entry: "src/App.svelte",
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
};

/** sv 1.12.1's `minimal` template with its Tailwind add-on: SvelteKit 3, which renders on a server. */
const kit: SvelteFixture = {
  label: "SvelteKit 3",
  lib: "#lib",
  entry: "src/routes/+page.svelte",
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
};

const svelteFixtures = { "svelte-vite": vite, sveltekit: kit } as const;

type SvelteFixtureName = keyof typeof svelteFixtures;

export function isSvelteFixtureName(name: string): name is SvelteFixtureName {
  return Object.hasOwn(svelteFixtures, name);
}

export const svelteFixtureNames = Object.keys(svelteFixtures).filter(isSvelteFixtureName);

/** The smoke gallery, then the docs' Svelte examples, which the page imports from `src/lib`. */
function page(lib: SvelteFixture["lib"]): string {
  // `#lib/*` is a package.json import, which names a file with its extension.
  const photos = `${lib}/examples/photos${lib === "#lib" ? ".ts" : ""}`;

  return `<script lang="ts">
  import { onMount } from "svelte";
  import OmbraGallery from "${lib}/components/ombra/ombra-gallery.svelte";
  import Gallery from "${lib}/examples/gallery.svelte";
  import Layouts from "${lib}/examples/layouts.svelte";
  import Lightbox from "${lib}/examples/lightbox.svelte";
  import { photos } from "${photos}";

  onMount(() => document.documentElement.setAttribute("${SVELTE_READY}", ""));
</script>

<main>
  <section aria-label="${smokeGalleryLabel}"><OmbraGallery items={photos} /></section>
  <Gallery />
  <Layouts />
  <Lightbox />
</main>
`;
}

/** Installs the items from the registry at `registryUrl` and checks the project they land in. */
export async function checkSvelteFixture(
  name: SvelteFixtureName,
  registryUrl: string,
): Promise<void> {
  const fixture = svelteFixtures[name];
  const dir = mkdtempSync(path.join(tmpdir(), `ombra-${name}-fixture-`));
  const { items } = svelteRegistry();
  const needed = new Set(items.flatMap((item) => item.registryDependencies));

  // Only the items no other item brings, so a missing registry dependency fails here.
  const added = items
    .filter((item) => !needed.has(`local:${item.name}`))
    .map((item) => `${registryUrl}/${item.name}.json`);

  const step = async (args: readonly string[]) => {
    console.log(`  ${name}: ${args.join(" ")}`);

    const [command = "", ...rest] = args;

    await run(command, rest, dir);
  };

  // `--overwrite` also answers the question about the global CSS, which has no other flag.
  const add = () => run(shadcnSvelte, ["add", ...added, "--yes", "--overwrite"], dir);

  try {
    fixture.write(dir);
    await step(npmInstall);
    console.log(`  ${name}: shadcn-svelte add (${added.length} items, ${items.length} in all)`);
    await add();

    const installed = snapshot(dir);

    for (const file of items.flatMap((item) => item.files)) {
      if (!existsSync(path.join(dir, "src/lib/components", file.target))) {
        throw new Error(`${file.target} was not installed`);
      }
    }

    // Without these, photos still open and close, but pull to dismiss and the morphs break.
    const css = [...installed].filter(([file]) => file.endsWith(".css")).join("\n");

    for (const rule of ["--ombra-pull-live", "::view-transition-", "@keyframes ombra-edge-fade"]) {
      if (!css.includes(rule)) throw new Error(`The global CSS has no ${rule}`);
    }

    await add();

    const changed = changedFiles(installed, snapshot(dir));

    if (changed.length > 0) {
      throw new Error(`Adding the items again changed ${changed.join(", ")}`);
    }

    const examples = path.join(root, "apps/docs/examples/svelte");

    mkdirSync(path.join(dir, "src/lib/examples"), { recursive: true });

    for (const file of readdirSync(examples)) {
      writeFileSync(
        path.join(dir, "src/lib/examples", file),
        readFileSync(path.join(examples, file), "utf8").replaceAll("$lib/", `${fixture.lib}/`),
      );
    }

    writeFileSync(path.join(dir, fixture.entry), page(fixture.lib));
    cpSync(path.join(root, "apps/docs/public/photos"), path.join(dir, fixture.assets, "photos"), {
      recursive: true,
    });

    for (const command of fixture.commands) await step(command);

    await smokeTest(
      dir,
      (port) => [
        "npx",
        "vite",
        "preview",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
      ],
      (line) => console.log(`  ${name}: ${line}`),
    );

    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${fixture.label}: ${items.length} items install, pass svelte-check, build, and open, browse and close on Chromium and WebKit`,
    );
  } catch (error) {
    throw new Error(`${fixture.label} (project kept at ${dir})`, { cause: error });
  }
}
