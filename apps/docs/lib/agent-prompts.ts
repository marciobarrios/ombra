import { installCommands, itemContents, layerInstallCommands, libraryFiles } from "./install";
import type { InstallCommand, RegistryItem } from "./install";
import { DOCS_ORIGIN } from "./origin";

/**
 * The prompts the docs offer to paste into a coding agent. A prompt for several frameworks has a
 * variant for each, and the panel a picker tab.
 */
export type PromptVariant = {
  /** The picker's label. */
  framework: string;
  text: string;
};

export type AgentPrompt = {
  /** Names the panel, such as "Setup prompt". */
  title: string;
  variants: readonly PromptVariant[];
};

/** One indented line per package manager, with `options` after each command. */
function commandLines(commands: readonly InstallCommand[], options = ""): string {
  return commands.map((entry) => `   ${entry.manager}: ${entry.command}${options}`).join("\n");
}

const installLines = commandLines(installCommands("ombra"));

/** How every React prompt says to run the commands in it. */
const runCommands =
  "Run every command with the project's package manager (pnpm dlx, npx, yarn dlx or bunx --bun). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.";

const reactSetup = `Set up Ombra in this project. Ombra is a React lightbox that the shadcn CLI copies into the project as source files.

${runCommands}

1. Check the requirements: React 19, Tailwind CSS 4 and TypeScript 5 or later. If one is missing or older, stop and tell me. Do not upgrade anything without asking.
2. If the project has no components.json, set up shadcn first. Before running init, add an \`@/*\` import alias if there is none (in a Vite app: in tsconfig.json, tsconfig.app.json and vite.config). Then run shadcn init, choose Base UI as the component library, and check that its files landed where the alias points. Init adds shadcn's theme to the global CSS file; say so in your report.
3. Add Ombra with the command for the project's package manager:

${installLines}

   It copies the files into an ombra folder in the components directory (components/ombra, or src/components/ombra in a src layout), installs @base-ui/react, @useombra/core and cn, and adds a few rules to the global CSS file.
4. Read ombra-root.tsx and ombra-dialog.tsx in the installed ombra folder. Read the other files there only when you need them. A finished grid gallery and a single-cover album install as their own items, ombra-gallery and ombra-album; add one only when I ask for it.
5. Add this note to AGENTS.md, creating the file if there is none, with the path where the files landed in place of components/ombra:

   ## Ombra
   Ombra is the lightbox in components/ombra, copied from ${DOCS_ORIGIN}. The files are ours to edit; the behaviour under them is the npm package @useombra/core. Before changing or using it, read the docs for agents at ${DOCS_ORIGIN}/llms.txt. Each file ends with a line naming the Ombra release it came from; keep it. To take a newer version, follow ${DOCS_ORIGIN}/docs/upgrading.md.

Do not build a lightbox yet. Tell me what you installed and changed.`;

const reactExample = `Add an Ombra lightbox to this page's images: pressing a thumbnail morphs it into the full image, swipe or the arrow keys move between photos, and a pull up or down closes it. Use our existing styles. Follow ${DOCS_ORIGIN}/docs/quick-start.md and check the parts in ${DOCS_ORIGIN}/docs/api.md.`;

const svelteInstallLines = commandLines(layerInstallCommands("svelte", "ombra"));

const svelteSetup = `Set up Ombra in this project. Ombra is a lightbox for Svelte 5 that the shadcn-svelte CLI copies into the project as source files. Its guide is ${DOCS_ORIGIN}/docs/svelte.md.

Run every command with the project's package manager (pnpm dlx, npx, yarn dlx or bun x). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.

1. Check the requirements: Svelte 5.57 or later, Tailwind CSS 4 and TypeScript 5 or 6. If one is missing or older, stop and tell me. Do not upgrade anything without asking.
2. If the project has no components.json, set up shadcn-svelte first, as the guide says for SvelteKit or Vite. Init adds shadcn's theme to the global CSS file; say so in your report.
3. Commit or stash nothing yourself, but check that the global CSS file has no uncommitted changes. If the components directory already has an ombra folder, stop and ask me, because the next command overwrites its files. Then add Ombra with the command for the project's package manager, with --yes --overwrite after it so it does not stop to ask:

${svelteInstallLines}

   It copies the files into an ombra folder in the components directory (src/lib/components/ombra), installs @ui-sdk/core, @ui-sdk/svelte, @useombra/core and cn, and adds a few rules to the global CSS file. Pin both @ui-sdk packages in package.json to the exact version it installed: UI SDK is in beta.
4. Read ombra-root.svelte and ombra-content.svelte in the installed ombra folder. Read the other files there only when you need them. A finished grid gallery and a single-cover album install as their own items, ombra-gallery and ombra-album; add one only when I ask for it.
5. Add this note to AGENTS.md, creating the file if there is none, with the path where the files landed in place of src/lib/components/ombra:

   ## Ombra
   Ombra is the lightbox in src/lib/components/ombra, copied from ${DOCS_ORIGIN}. The files are ours to edit; the behaviour under them is the npm package @useombra/core. Before changing or using it, read ${DOCS_ORIGIN}/docs/svelte.md. Each file ends with a line naming the Ombra release it came from; keep it.

Do not build a lightbox yet. Tell me what you installed and changed.`;

const svelteExample = `Add an Ombra lightbox to this page's images: pressing a thumbnail morphs it into the full image, swipe or the arrow keys move between photos, and a pull up or down closes it. Use our existing styles. Follow ${DOCS_ORIGIN}/docs/svelte.md.`;

const vueInstallLines = commandLines(layerInstallCommands("vue", "ombra"));

const vueSetup = `Set up Ombra in this project. Ombra is a lightbox for Vue 3 that the shadcn-vue CLI copies into the project as source files. Its guide is ${DOCS_ORIGIN}/docs/vue.md.

Run every command with the project's package manager (pnpm dlx, npx, yarn dlx or bun x). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.

1. Check the requirements: Vue 3.5 or later, Tailwind CSS 4 and TypeScript 5 or 6, and Nuxt 4 in a Nuxt project. If one is missing or older, stop and tell me. Do not upgrade anything without asking.
2. If the project has no components.json, set up shadcn-vue first, as the guide says for Nuxt or Vite. Init adds shadcn's theme to the global CSS file; say so in your report.
3. Commit or stash nothing yourself, but check that the global CSS file has no uncommitted changes. If the components directory already has an ombra folder, stop and ask me, because the next command overwrites its files. Then add Ombra with the command for the project's package manager, with --yes --overwrite after it so it does not stop to ask:

${vueInstallLines}

   It copies the files into an ombra folder in the components directory (src/components/ombra, or app/components/ombra in Nuxt), installs @ui-sdk/core, @ui-sdk/vue, @useombra/core and cn, and adds a few rules to the global CSS file. Pin both @ui-sdk packages in package.json to the exact version it installed: UI SDK is in beta.
4. Read ombra-root.vue and ombra-content.vue in the installed ombra folder. Read the other files there only when you need them. A finished grid gallery and a single-cover album install as their own items, ombra-gallery and ombra-album; add one only when I ask for it.
5. Add this note to AGENTS.md, creating the file if there is none, with the path where the files landed in place of src/components/ombra:

   ## Ombra
   Ombra is the lightbox in src/components/ombra, copied from ${DOCS_ORIGIN}. The files are ours to edit; the behaviour under them is the npm package @useombra/core. Before changing or using it, read ${DOCS_ORIGIN}/docs/vue.md. Each file ends with a line naming the Ombra release it came from; keep it.

Do not build a lightbox yet. Tell me what you installed and changed.`;

const vueExample = `Add an Ombra lightbox to this page's images: pressing a thumbnail morphs it into the full image, swipe or the arrow keys move between photos, and a pull up or down closes it. Use our existing styles. Follow ${DOCS_ORIGIN}/docs/vue.md.`;

const solidInstallLines = commandLines(layerInstallCommands("solid", "ombra"));

const solidSetup = `Set up Ombra in this project. Ombra is a lightbox for Solid 2 that the shadcn CLI copies into the project as source files. Its guide is ${DOCS_ORIGIN}/docs/solid.md.

Run every command with the project's package manager (pnpm dlx, npx, yarn dlx or bun x). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.

1. Check the requirements: Solid 2, Tailwind CSS 4 and TypeScript 5 or later. If one is missing or older, such as Solid 1 or SolidStart, stop and tell me. Do not upgrade anything without asking.
2. If the project has no components.json, write it by hand and add the @ alias, as the guide says for Vite. Do not run shadcn init: it installs React packages. If components.json names solid-ui.com in its $schema, shadcn cannot read it: write components.shadcn.json as "With Solid UI" in the guide says, put it in place of components.json just before the command in step 3, and put Solid UI's file back right after.
3. Commit or stash nothing yourself, but check that the global CSS file has no uncommitted changes. If the components directory already has an ombra folder, stop and ask me, because the next command overwrites its files. Then add Ombra with the command for the project's package manager, with --yes --overwrite after it so it does not stop to ask:

${solidInstallLines}

   It copies the files into an ombra folder in the components directory (src/components/ombra), installs @ui-sdk/core, @ui-sdk/solid, @useombra/core and cn, and adds a few rules to the global CSS file. If it also added a @custom-variant dark line there, and the site follows the system's colour scheme, delete that line. Pin both @ui-sdk packages in package.json to the exact version it installed: UI SDK is in beta.
4. Read ombra-root.tsx and ombra-content.tsx in the installed ombra folder. Read the other files there only when you need them. A finished grid gallery and a single-cover album install as their own items, ombra-gallery and ombra-album; add one only when I ask for it.
5. Add this note to AGENTS.md, creating the file if there is none, with the path where the files landed in place of src/components/ombra:

   ## Ombra
   Ombra is the lightbox in src/components/ombra, copied from ${DOCS_ORIGIN}. The files are ours to edit; the behaviour under them is the npm package @useombra/core. Before changing or using it, read ${DOCS_ORIGIN}/docs/solid.md. Each file ends with a line naming the Ombra release it came from; keep it.

Do not build a lightbox yet. Tell me what you installed and changed.`;

const solidExample = `Add an Ombra lightbox to this page's images: pressing a thumbnail morphs it into the full image, swipe or the arrow keys move between photos, and a pull up or down closes it. Use our existing styles. Follow ${DOCS_ORIGIN}/docs/solid.md.`;

const htmlSetup = `Set up Ombra in this project. Ombra is a lightbox of custom elements for a plain HTML page, Astro, and any framework without an Ombra version of its own. Nothing is copied into the project: there is no components.json, no shadcn CLI and no files to edit. Its guide is ${DOCS_ORIGIN}/docs/web-components.md.

Run every command with the project's package manager (pnpm, npm, yarn or bun). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.

1. Check what this project is. If it is React, Svelte, Vue or Solid, stop and tell me: those have their own Ombra versions. If it is a plain HTML page with no bundler, use the CDN files in step 3. Otherwise, including Astro, use the npm package in step 2.
2. Install @useombra/web with the project's package manager:

   npm: npm install @useombra/web
   pnpm: pnpm add @useombra/web
   yarn: yarn add @useombra/web
   bun: bun add @useombra/web

   Import it once, in code that runs in the browser: \`import "@useombra/web";\`. If the project has Tailwind CSS 4, leave ombra.css out and add \`@import "@useombra/web/tailwind.css";\` to the stylesheet that already imports Tailwind. If it has no Tailwind, import \`@useombra/web/ombra.css\` instead. In Astro, import the stylesheet from a component's frontmatter or from a layout that has a \`<head>\`.
3. On a plain HTML page, link the stylesheet and the script from a CDN, and put the stylesheet before your own:

   https://cdn.jsdelivr.net/npm/@useombra/web@0.1/dist/ombra.css
   https://cdn.jsdelivr.net/npm/@useombra/web@0.1/dist/cdn/ombra.js

   @0.1 in both addresses takes fixes by itself. For a site in production, put the same exact version in both. A plain page has no Tailwind, so use ombra.css. If the page does load Tailwind CSS 4, leave ombra.css out and follow the Tailwind section of the guide.
4. Add this note to AGENTS.md, creating the file if there is none:

   ## Ombra
   Ombra is the lightbox from the npm package @useombra/web, or from its CDN files on a plain HTML page. Nothing is copied into the project. Before changing or using it, read ${DOCS_ORIGIN}/docs/web-components.md.

Do not build a lightbox yet. Tell me what you installed and changed.`;

const htmlExample = `Add an Ombra lightbox to this page's images: pressing a thumbnail morphs it into the full image, swipe or the arrow keys move between photos, and a pull up or down closes it. Use our existing styles. Follow ${DOCS_ORIGIN}/docs/web-components.md.`;

const htmlSetupVariant: PromptVariant = { framework: "HTML", text: htmlSetup };
const htmlExampleVariant: PromptVariant = { framework: "HTML", text: htmlExample };

export const setupPrompt: AgentPrompt = {
  title: "Setup prompt",
  variants: [
    { framework: "React", text: reactSetup },
    { framework: "Svelte", text: svelteSetup },
    { framework: "Vue", text: vueSetup },
    { framework: "Solid", text: solidSetup },
    htmlSetupVariant,
  ],
};

export const examplePrompt: AgentPrompt = {
  title: "Example prompt",
  variants: [
    { framework: "React", text: reactExample },
    { framework: "Svelte", text: svelteExample },
    { framework: "Vue", text: vueExample },
    { framework: "Solid", text: solidExample },
    htmlExampleVariant,
  ],
};

/** The HTML variant alone, for the HTML and Astro guide, where a framework picker would be noise. */
export const htmlSetupPrompt: AgentPrompt = {
  title: "Setup prompt",
  variants: [htmlSetupVariant],
};

export const htmlExamplePrompt: AgentPrompt = {
  title: "Example prompt",
  variants: [htmlExampleVariant],
};

const reactUpgrade = `Upgrade Ombra in this project to its newest release. Ombra is a React lightbox that the shadcn CLI copied into an ombra folder in the components directory (components/ombra, src/components/ombra in a src layout, or app/components/ombra in React Router). I may have edited those files, and my edits must survive.

First read the upgrade guide, ${DOCS_ORIGIN}/docs/upgrading.md, and what each release changed, ${DOCS_ORIGIN}/docs/changelog.md. ${runCommands}

1. Find the installed release. The last line of each file in the ombra folder names the release and the item it came from. Ombra's files from before 0.1.0 have no such line. If a last line says "From @useombra/core" and a version, not "From Ombra", the project copies the behaviour core, or part of it, on purpose: stop and ask me how to go on.
2. If the project is not in git, or git ignores the ombra folder, stop and tell me: nothing could undo the next steps. If git shows uncommitted changes, stop and ask me to commit them. Then find my edits: in the git history, find the commit that added each Ombra file, or that last upgraded it, and compare that version with the file now. Write down every edit, file by file. If the history cannot tell my edits from Ombra's code, say so, and ask me about any line you are unsure of.
3. Review what the new release changes before you write anything. For each Ombra item the project uses, run its command with --diff. Leave out ombra-morph, whose files are now old copies (step 6). For the ombra item:

${commandLines(installCommands("ombra"), " --diff")}

   The other items have the same address with their own name, such as ombra-gallery.json. --diff alone prints only the first five files. To see another one, name it, as in --diff ombra-viewer.tsx. In the changelog, read the breaking changes of every release after ours.
4. Take the new files: run the same commands with --overwrite in place of --diff, for the same items. Then put each of my edits back into the new files. Keep the release's lines around them, and keep each file's new last line. A three-way merge does this well: the version you found in step 2, my file from the last commit, and the new file. If the release rewrote the code an edit was in and you cannot tell where the edit goes now, show it to me and ask. --overwrite can also replace files outside the ombra folder, such as lib/utils.ts, and add a second copy of a rule to the global CSS file: check the git diff, restore anything of mine it removed, and delete the copies it added.
5. Update @useombra/core to the newest version its range in package.json allows, with the package manager's update command.
6. Look for old core files. Before Ombra 0.2.0, the gestures, morphs and zoom were copied into the ombra folder too. They now come from @useombra/core, and shadcn does not delete the old copies. Ombra's own files are now only these: ${libraryFiles.join(", ")}. Any other file directly in the ombra folder that came from Ombra is an old copy. For these files:
   - If our own code imports one, import it from the package instead, such as @useombra/core/gallery-state. The package does not export every file. If it lacks the one we import, keep that import for now and ask me: the ombra-morph item still copies morph.ts, geometry.ts, types.ts and frame-sampler.ts for this.
   - Tell me about every edit you found in them in step 2. Those edits no longer do anything, and ${DOCS_ORIGIN}/docs/installation.md explains how to copy the core to keep them.
   - List the files and ask me before you delete them. Do not delete any until I say yes. Until then they may fail the typecheck: do not edit them for that.
7. Run the project's typecheck, lint and build, and fix what the upgrade broke. Tell me which errors are only in the old copies, since deleting those clears them.

Do not commit. Tell me which release we came from and which we are on now, which of my edits you kept and where, and what still needs my answer.`;

export const upgradePrompt: AgentPrompt = {
  title: "Upgrade prompt",
  variants: [{ framework: "React", text: reactUpgrade }],
};

/** What an example page knows about its example. */
type ExampleSource = {
  title: string;
  description: string;
  item: RegistryItem;
  /** The page's Markdown version, such as `/docs/examples/minimal.md`. */
  markdownPath: string;
};

/** The prompt on an example's page: install its item, then fit it to the reader's page. */
export function exampleInstallPrompt({
  title,
  description,
  item,
  markdownPath,
}: ExampleSource): AgentPrompt {
  const { directory } = itemContents(item);

  // The modal routes example also ships Next.js pages, which nothing imports.
  const pages = item.files
    .map((file) => file.target)
    .filter((target) => !target.startsWith("@components/"));

  const text = `Add an Ombra lightbox to my page, starting from Ombra's "${title}" example. Ombra is a React lightbox that the shadcn CLI copies into the project as source files. The example: ${description}

If it is not clear which page I mean, ask me first. ${runCommands}

1. Check the requirements: React 19, Tailwind CSS 4, TypeScript 5 or later, and a components.json from shadcn. If one is missing or older, stop and tell me. ${DOCS_ORIGIN}/docs/installation.md has the setup. If git shows uncommitted changes, stop and ask me to commit them. If the components directory already has ombra/ombra-root.tsx, its last line names the Ombra release: if that is older than the newest one in ${DOCS_ORIGIN}/docs/changelog.md, or there is no such line, stop and tell me to upgrade first with ${DOCS_ORIGIN}/docs/upgrading.md.
2. Install the example with the command for the project's package manager:

${commandLines(installCommands(item.name))}

   It copies the example into an examples folder (${directory}, under src in a src layout or app in React Router), and installs the Ombra parts and packages it needs.${pages.length > 0 ? ` In a Next.js app it also adds the routes the example needs, under src in a src layout: ${pages.join(", ")}. Keep them. You can rename the gallery folder to fit my page: the components read it from the URL.` : ""} If it asks to overwrite a file that is already there, answer no: the file may hold my edits. If it adds a second copy of a rule to the global CSS file, delete the copy.
3. Read the installed example and ${DOCS_ORIGIN}${markdownPath}, which explains what each part of it does.
4. Adapt it to my page. Use the page's own photos and media in place of the example's, and our existing components and styles. Fill in every field the example's items have, with a stable id, alt text and the real width and height for each. Move the finished component to where the page's other components live and update every import of it, then delete the files this install added to the examples folder that nothing imports any more. Leave the files that were there before.
5. Run the project's typecheck and lint, if it has them, and fix what you added.

Constraints:
${item.docs}

Tell me what you installed, added and changed.`;

  return { title: "Prompt", variants: [{ framework: "React", text }] };
}
