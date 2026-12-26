/**
 * The Solid, Svelte and Vue half of the install matrix. The check adds a layer's recipes and layouts
 * (their dependencies bring every other item) to a project with the CLI the layer's docs name, renders them with the
 * docs' examples for that layer, runs its typecheck and production build, then the browser smoke test.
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

import { layerRegistry } from "../registry/layers.ts";
import type { Layer } from "../registry/version-line.ts";
import { npmInstall } from "./fixtures.ts";
import type { LayerFixture } from "./layer-fixture.ts";
import { changedFiles, run, snapshot } from "./project.ts";
import { smokeTest } from "./smoke.ts";
import { solidFixtures } from "./solid.ts";
import { svelteFixtures } from "./svelte.ts";
import { vueFixtures } from "./vue.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const layerFixtures = { ...solidFixtures, ...svelteFixtures, ...vueFixtures } as const;

/** Each layer's fixtures, and the CLI that installs its items. */
const layers = [
  { layer: "solid", cli: "shadcn", fixtures: solidFixtures },
  { layer: "svelte", cli: "shadcn-svelte", fixtures: svelteFixtures },
  { layer: "vue", cli: "shadcn-vue", fixtures: vueFixtures },
] as const satisfies readonly { layer: Layer; cli: string; fixtures: object }[];

type LayerFixtureName = keyof typeof layerFixtures;

export function isLayerFixtureName(name: string): name is LayerFixtureName {
  return Object.hasOwn(layerFixtures, name);
}

export const layerFixtureNames = Object.keys(layerFixtures).filter(isLayerFixtureName);

/** Installs a layer's items from the registry at `registryUrl` and checks the project they land in. */
export async function checkLayerFixture(
  name: LayerFixtureName,
  registryUrl: string,
): Promise<void> {
  const found = layers.find(({ fixtures }) => Object.hasOwn(fixtures, name));

  if (!found) throw new Error(`No layer has the fixture ${name}.`);

  const { layer, cli } = found;
  const fixture: LayerFixture = layerFixtures[name];
  const dir = mkdtempSync(path.join(tmpdir(), `ombra-${name}-fixture-`));
  const { items } = layerRegistry(layer);

  // `local:ombra` in the Svelte registry, and the item's URL in the others.
  const needed = new Set(
    items.flatMap((item) =>
      item.registryDependencies.map((entry) =>
        path.basename(entry.replace(/^local:/, ""), ".json"),
      ),
    ),
  );

  // Only the items no other item brings, so a missing registry dependency fails here.
  const added = items
    .filter((item) => !needed.has(item.name))
    .map((item) => `${registryUrl}/${layer}/${item.name}.json`);

  const step = async (args: readonly string[]) => {
    console.log(`  ${name}: ${args.join(" ")}`);

    const [command = "", ...rest] = args;

    await run(command, rest, dir);
  };

  // `--overwrite` also answers shadcn-svelte's question about the global CSS, which has no other flag.
  const add = () =>
    run(path.join(root, "node_modules/.bin", cli), ["add", ...added, "--yes", "--overwrite"], dir);

  try {
    fixture.write(dir);
    await step(npmInstall);
    console.log(`  ${name}: ${cli} add (${added.length} items, ${items.length} in all)`);
    await add();

    const installed = snapshot(dir, fixture.source);

    for (const file of items.flatMap((item) => item.files)) {
      const target = `ombra/${path.basename(file.path)}`;

      if (!existsSync(path.join(dir, fixture.components, target))) {
        throw new Error(`${target} was not installed`);
      }
    }

    // Without these, photos still open and close, but pull to dismiss and the morphs break.
    const css = [...installed].filter(([file]) => file.endsWith(".css")).join("\n");

    for (const rule of ["--ombra-pull-live", "::view-transition-", "@keyframes ombra-edge-fade"]) {
      if (!css.includes(rule)) throw new Error(`The global CSS has no ${rule}`);
    }

    await add();

    const changed = changedFiles(installed, snapshot(dir, fixture.source));

    if (changed.length > 0) {
      throw new Error(`Adding the items again changed ${changed.join(", ")}`);
    }

    const examples = path.join(root, "apps/docs/examples", layer);
    const adapt = fixture.example ?? ((source: string) => source);

    mkdirSync(path.join(dir, fixture.examples), { recursive: true });

    for (const file of readdirSync(examples)) {
      writeFileSync(
        path.join(dir, fixture.examples, file),
        adapt(readFileSync(path.join(examples, file), "utf8")),
      );
    }

    writeFileSync(path.join(dir, fixture.entry), fixture.page);
    cpSync(path.join(root, "apps/docs/public/photos"), path.join(dir, fixture.assets, "photos"), {
      recursive: true,
    });

    for (const command of fixture.commands) await step(command);

    await smokeTest(dir, fixture.serve, (line) => console.log(`  ${name}: ${line}`));

    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${fixture.label}: ${items.length} items install, typecheck, build, and open, browse and close on Chromium and WebKit`,
    );
  } catch (error) {
    throw new Error(`${fixture.label} (project kept at ${dir})`, { cause: error });
  }
}
