/**
 * The Web Components half of the install matrix: `@useombra/web`, packed from this checkout with its
 * core, on a plain HTML page and in an Astro project. The pages are the docs' own examples
 * (`apps/docs/examples/web`), and each goes through the browser smoke test.
 */
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { pack } from "../core-package/consumer.ts";
import type { PackedPackage } from "../core-package/consumer.ts";
import { npmInstall, strict, writer } from "./fixtures.ts";
import { run } from "./project.ts";
import { smokeTest } from "./smoke.ts";
import type { SmokePage } from "./smoke.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const examples = path.join(root, "apps/docs/examples/web");
const example = (file: string) => readFileSync(path.join(examples, file), "utf8");

type WebFixture = {
  label: string;
  /** The folder the site serves files from. */
  assets: string;
  write: (dir: string, packages: { core: PackedPackage; web: PackedPackage }) => void;
  /** Installs what it needs, then typechecks and builds. */
  commands: readonly (readonly string[])[];
  /** Serves the page or the build. */
  serve: (port: number) => readonly string[];
  pages: readonly SmokePage[];
};

const CDN = "https://cdn.jsdelivr.net/npm/@useombra/web@0.1/";

/** Pages with no build step. The package's files stand in for the CDN's. */
const html: WebFixture = {
  label: "Plain HTML",
  assets: ".",
  write(dir) {
    for (const file of readdirSync(examples).filter((name) => name.endsWith(".html"))) {
      const page = example(file).replaceAll(CDN, "/package/");

      if (!page.includes("/package/dist/cdn/ombra.js") || page.includes("https://")) {
        throw new Error(`${file} loads something other than ${CDN}`);
      }

      writeFileSync(path.join(dir, file), page);
    }
  },
  commands: [["tar", "-xf", "useombra-web.tgz"]],
  serve: (port) => ["python3", "-m", "http.server", String(port), "--bind", "127.0.0.1"],
  pages: [{ path: "gallery.html" }, { path: "lightbox.html" }],
};

/** The Tailwind setup and the labels of the docs' guide, which its two example pages leave out. */
const TAILWIND_GALLERY = `---
import "../styles/global.css";

import { photos } from "../photos";
---

<ombra-gallery data-items={JSON.stringify(photos)}></ombra-gallery>

<script>
  import "@useombra/web";

  import { spanish } from "../labels";

  const gallery = document.querySelector("ombra-gallery");

  if (gallery) {
    gallery.labels = spanish;
    gallery.items = JSON.parse(gallery.dataset.items ?? "[]");
  }
</script>
`;

/** Astro links a component's styles from the page's `<head>`. */
const astroPage = (component: string) => `---
import Example from "../components/${component}.astro";
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>ombra</title>
  </head>
  <body>
    <Example />
  </body>
</html>
`;

/** create-astro 5.3.3's `minimal` template, with Tailwind as `astro add tailwind` sets it up. */
const astro: WebFixture = {
  label: "Astro 7",
  assets: "public",
  write(dir, { core, web }) {
    const { text, json } = writer(dir);

    json("package.json", {
      name: "ombra-astro",
      private: true,
      type: "module",
      dependencies: {
        astro: "7.5.3",
        "@tailwindcss/vite": "4.3.5",
        tailwindcss: "4.3.5",
        [core.name]: "file:useombra-core.tgz",
        [web.name]: "file:useombra-web.tgz",
      },
      devDependencies: { "@astrojs/check": "0.9.12", typescript: "6.0.3" },
    });
    json("tsconfig.json", {
      extends: "astro/tsconfigs/strict",
      compilerOptions: strict,
      include: [".astro/types.d.ts", "**/*"],
      exclude: ["dist"],
    });
    text(
      "astro.config.mjs",
      `import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({ vite: { plugins: [tailwindcss()] } });
`,
    );
    text("src/photos.ts", example("photos.ts"));
    text("src/labels.ts", example("labels.ts"));
    text(
      "src/styles/global.css",
      '@import "tailwindcss";\n@import "@useombra/web/tailwind.css";\n',
    );
    text("src/components/gallery.astro", example("gallery.astro"));
    text("src/components/lightbox.astro", example("lightbox.astro"));
    text("src/components/tailwind.astro", TAILWIND_GALLERY);

    for (const component of ["gallery", "lightbox", "tailwind"]) {
      text(`src/pages/${component}.astro`, astroPage(component));
    }
  },
  commands: [npmInstall, ["npx", "astro", "check"], ["npx", "astro", "build"]],
  // Run by a coding agent, Astro serves in the background and the command exits. `--ignore-lock`
  // keeps it in the foreground, where the check can stop it.
  serve: (port) => [
    ...["npx", "astro", "preview", "--ignore-lock"],
    ...["--host", "127.0.0.1", "--port", String(port)],
  ],
  pages: [{ path: "gallery/" }, { path: "lightbox/" }, { path: "tailwind/", closeName: "Cerrar" }],
};

const webFixtures = { html, astro } as const;

type WebFixtureName = keyof typeof webFixtures;

export function isWebFixtureName(name: string): name is WebFixtureName {
  return Object.hasOwn(webFixtures, name);
}

export const webFixtureNames = Object.keys(webFixtures).filter(isWebFixtureName);

/** Packs the elements and their core, and checks them on the fixture's pages. */
export async function checkWebFixture(name: WebFixtureName): Promise<void> {
  const fixture: WebFixture = webFixtures[name];
  const dir = mkdtempSync(path.join(tmpdir(), `ombra-${name}-fixture-`));

  try {
    const packages = { core: pack("core", dir), web: pack("web", dir) };

    for (const [folder, { tarball }] of Object.entries(packages)) {
      renameSync(tarball, path.join(dir, `useombra-${folder}.tgz`));
    }

    fixture.write(dir, packages);
    mkdirSync(path.join(dir, fixture.assets), { recursive: true });
    cpSync(path.join(root, "apps/docs/public/photos"), path.join(dir, fixture.assets, "photos"), {
      recursive: true,
    });

    for (const args of fixture.commands) {
      console.log(`  ${name}: ${args.join(" ")}`);

      const [command = "", ...rest] = args;

      await run(command, rest, dir);
    }

    await smokeTest(dir, fixture.serve, (line) => console.log(`  ${name}: ${line}`), fixture.pages);

    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${fixture.label}: ${fixture.pages.map((page) => page.path).join(", ")} open, browse and close on Chromium and WebKit`,
    );
  } catch (error) {
    throw new Error(`${fixture.label} (project kept at ${dir})`, { cause: error });
  }
}
