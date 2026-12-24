import { installCommands } from "./install";
import { DOCS_ORIGIN } from "./origin";

/**
 * The prompts the Quick start leads with. Each one has a variant per framework, so when Vue,
 * Svelte or Solid ship (MAR-40) they add an entry here and the page grows a picker tab.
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

const installLines = installCommands("ombra")
  .map((entry) => `   ${entry.manager}: ${entry.command}`)
  .join("\n");

const reactSetup = `Set up Ombra in this project. Ombra is a React lightbox that the shadcn CLI copies into the project as source files.

Run every command with the project's package manager (pnpm dlx, npx, yarn dlx or bunx --bun). If a package manager policy, such as a minimum release age, blocks an install, stop and ask me rather than working around it.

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

export const setupPrompt: AgentPrompt = {
  title: "Setup prompt",
  variants: [{ framework: "React", text: reactSetup }],
};

export const examplePrompt: AgentPrompt = {
  title: "Example prompt",
  variants: [{ framework: "React", text: reactExample }],
};
