import { examplePrompt, setupPrompt } from "./agent-prompts";
import type { Guide, GuideBlock, GuideSection } from "./guides";
import { itemContents, ombraRegistry, registryItems } from "./install";
import type { RegistryItem } from "./install";

/** Shared by the introduction and the behaviour notes. */
export const browserSupport: GuideSection = {
  id: "browser-support",
  title: "Browser support",
  blocks: [
    {
      kind: "text",
      text: "Ombra supports current browsers on desktop and mobile: Chrome, Edge, Safari on macOS and iOS, and Firefox. Its styles are Tailwind CSS 4, and it registers `--ombra-pull-live` and uses dynamic viewport units, so the oldest versions that run it are Chrome and Edge 111, Safari 16.4 and Firefox 128.",
    },
    {
      kind: "list",
      items: [
        "`flip`, the default morph, runs wherever the Web Animations API does. `vt` needs View Transitions, and runs `flip` in a browser without them.",
        "With reduced motion on, every morph is a short fade.",
        'On a device that cannot keep up, such as a phone in Low Power Mode, the viewer steps down to a cheaper morph for the rest of the page\'s session: a skipped view transition or dropped frames in the first two morphs turn `vt` into `flip` and `flip` into `fade`. `morphFallback="off"` on `OmbraRoot` keeps the morph you asked for.',
        "The automated tests run in Chromium and WebKit, on a desktop window and on phone-sized touch screens.",
      ],
    },
  ],
};

/** The Getting started pages: introduction, installation and quick start. */

export const introduction: Guide = {
  slug: "introduction",
  title: "Introduction",
  description:
    "Ombra is a lightbox for React, Svelte, Vue and Solid you copy into your project. A pressed photo morphs into a full-screen viewer, and the viewer closes back onto it.",
  sections: [
    {
      id: "what-it-is",
      title: "What Ombra is",
      blocks: [
        {
          kind: "text",
          text: "Ombra turns the photos on a page into a lightbox. Press one and it grows into a full-screen viewer. Swipe, scroll sideways on a trackpad or use the arrow keys to move between photos, pinch or double-tap to zoom, and pull up or down to close. The viewer closes back onto the thumbnail of the photo it shows.",
        },
        {
          kind: "text",
          text: "This page and most of the docs show the React version. In a Svelte 5 project, start with [Svelte and SvelteKit](/docs/svelte), in a Vue 3 project with [Vue and Nuxt](/docs/vue), and in a Solid 2 project with [Solid](/docs/solid): each installs with a different command and has its own dependencies. For plain HTML, Astro or another framework, Ombra is a package of custom elements: see [HTML and Astro](/docs/web-components).",
        },
        {
          kind: "text",
          text: "You build the lightbox from parts in JSX: a root that holds the state, a trigger per photo, the dialog, the slides and any controls you want. Two recipes, a grid gallery and a single-cover album, are lightboxes already written from those parts. [Anatomy](/docs/anatomy) shows how the parts fit together.",
        },
      ],
    },
    {
      id: "copied-source",
      title: "You own the source",
      blocks: [
        {
          kind: "text",
          text: "Ombra's React files come from a shadcn registry. The shadcn CLI copies them into an `ombra` folder inside your `components` folder (the one your `components` alias points at), and from then on they are your code: change the markup, the classes or the composition as you would any other component.",
        },
        {
          kind: "text",
          text: "The behaviour under them (the gestures, the morphs, zoom and the gallery's state) is an npm package, `@useombra/core`, so a fix to it reaches you as a package update.",
        },
        {
          kind: "list",
          items: [
            "Each copied file's last line names the Ombra release it came from. The [upgrade guide](/docs/upgrading) shows how to review and take a newer one, and how to update the core.",
            "If you would rather own every line, you can [copy the core too](/docs/installation#core).",
            "The files import each other by relative path, so keep them together in one directory.",
            "The styles are Tailwind CSS classes, merged through `cn()`, so a `className` you pass wins over the default.",
          ],
        },
      ],
    },
    {
      id: "dependencies",
      title: "Dependencies",
      blocks: [
        {
          kind: "list",
          items: [
            "**React 19.**",
            "**`@base-ui/react`** for the dialog: focus trapping, the inert page behind it, scroll locking and the accessible name.",
            "**`@useombra/core`** for the behaviour. It has no dependencies of its own.",
            "**`cn`** to merge class names.",
          ],
        },
        {
          kind: "text",
          text: "There is no animation library. The morph runs on the Web Animations API, or on a View Transition when you ask for one. The slides are a native CSS scroll-snap track. Pull to dismiss and zoom are pointer events and CSS transforms. Values that change every frame live in CSS variables, so a drag does not re-render React.",
        },
      ],
    },
    browserSupport,
    {
      id: "next",
      title: "Next",
      blocks: [
        {
          kind: "list",
          items: [
            "[Installation](/docs/installation): the command for each registry item and the files it adds.",
            "[Svelte and SvelteKit](/docs/svelte): the same lightbox in Svelte 5 components.",
            "[Vue and Nuxt](/docs/vue): the same lightbox in Vue 3 components.",
            "[Solid](/docs/solid): the same lightbox in Solid 2 components.",
            "[HTML and Astro](/docs/web-components): the same lightbox as custom elements.",
            "[Quick start](/docs/quick-start): a prompt that sets Ombra up through your coding agent, and the smallest working lightbox, built from the parts.",
          ],
        },
      ],
    },
  ],
};

function fileTree(directory: string, files: readonly string[]): string {
  const lines = files.map((file, index) => `${index === files.length - 1 ? "└──" : "├──"} ${file}`);

  return [`${directory}/`, ...lines].join("\n");
}

function code(names: readonly string[]): string {
  const quoted = names.map((name) => `\`${name}\``);

  if (quoted.length < 2) return quoted.join("");

  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

/** What `shadcn add` writes for one item, read from `registry.json`. */
function itemSection(item: RegistryItem): Guide["sections"][number] {
  const contents = itemContents(item);

  // Ombra items name each other by URL; the docs call them by name.
  const ombraDependencies = contents.registryDependencies
    .filter((dependency) => dependency !== "utils")
    .map((dependency) => dependency.slice(dependency.lastIndexOf("/") + 1, -".json".length));

  const adds = [
    `${contents.files.length} ${contents.files.length === 1 ? "file" : "files"} in \`${contents.directory}\`.`,
    ...(contents.dependencies.length > 0
      ? [
          `The npm ${contents.dependencies.length > 1 ? "packages" : "package"} ${code(contents.dependencies)}.`,
        ]
      : []),
    ...(contents.registryDependencies.includes("utils")
      ? ["shadcn's `utils` item (`lib/utils.ts`), when your project does not have it yet."]
      : []),
    ...(ombraDependencies.length > 0
      ? [`The ${code(ombraDependencies)} ${ombraDependencies.length > 1 ? "items" : "item"}.`]
      : []),
    ...(contents.css
      ? [
          "Rules in your global CSS file for pull to dismiss, hiding the chrome, and forced colours.",
        ]
      : []),
  ];

  const blocks: GuideBlock[] = [
    { kind: "text", text: item.description },
    { kind: "install", item: item.name },
    { kind: "text", text: "It adds:" },
    { kind: "list", items: adds },
    { kind: "tree", text: fileTree(contents.directory, contents.files) },
  ];

  return { id: item.name, title: item.name, blocks };
}

/** The two ways to have the behaviour in a project: from npm, or copied (MAR-298). */
const behaviourCore: GuideSection = {
  id: "core",
  title: "The behaviour core: from npm or copied",
  blocks: [
    {
      kind: "text",
      text: "**From npm** is the default, and the commands on this page set it up. `shadcn add` copies the React files and adds `@useombra/core` to your `package.json` with a caret range. Fixes to gestures, morphs and zoom then arrive with a normal package update, and leave the files you have edited alone. See [Update the behaviour core](/docs/upgrading#core).",
    },
    {
      kind: "text",
      text: "**Copied** puts the core's TypeScript source in your project too, so you own every line. The cost is that fixes no longer arrive by themselves: you add `ombra-core` again and merge. To switch a project over:",
    },
    {
      kind: "list",
      items: [
        "Add `ombra-core` with the command [below](#ombra-core). Its files go next to the React parts.",
        "In the files in `components/ombra`, replace `@useombra/core/` with `./` in the imports.",
        "Uninstall the package: `npm uninstall @useombra/core`.",
      ],
    },
    {
      kind: "text",
      text: "Adding any other Ombra item later, or the same one again, brings the package and its imports back, so repeat the last two steps after it.",
    },
  ],
};

export const installation: Guide = {
  slug: "installation",
  title: "Installation",
  description:
    "Add Ombra with the shadcn CLI. Each registry item has one command, which copies its React files into your project and installs the behaviour under them from npm.",
  sections: [
    {
      id: "with-your-agent",
      title: "With your agent",
      blocks: [
        {
          kind: "text",
          text: "Pick your framework, then copy this prompt into your coding agent. It checks the requirements and installs Ombra. To do it by hand, follow the rest of this page.",
        },
        { kind: "prompt", prompt: setupPrompt },
      ],
    },
    {
      id: "requirements",
      title: "Requirements",
      blocks: [
        {
          kind: "text",
          text: "This page is for React. For Svelte 5, see [Svelte and SvelteKit](/docs/svelte), for Vue 3, [Vue and Nuxt](/docs/vue), for Solid 2, [Solid](/docs/solid), and for anything else, [HTML and Astro](/docs/web-components).",
        },
        {
          kind: "list",
          items: [
            "A React 19 project with Tailwind CSS 4 and TypeScript 5 or later, such as a Next.js App Router, Vite or React Router app.",
            "shadcn 4.7 or later, set up in it. Run `npx shadcn init` once if the project has no `components.json`. The examples in these docs import from `@/components/ombra`, through shadcn's default `@/` alias, and `shadcn add` rewrites that to your project's alias, such as `~/components/ombra` in React Router.",
            "Ombra's files go in an `ombra` folder inside the folder your `components` alias points at: `components/ombra`, `src/components/ombra` in a `src/` project, or `app/components/ombra` in a React Router app.",
          ],
        },
        {
          kind: "text",
          text: "`ombra` holds the parts you compose a lightbox from. It installs `ombra-zoom` and the npm package `@useombra/core`, the behaviour every part runs on, with it. Install `ombra-morph` or `ombra-zoom` alone only to use a helper without the lightbox. The recipes, lightboxes already written from the parts, are items of their own: `ombra-gallery` and `ombra-album` each install `ombra` with them. `ombra-bento` and `ombra-mosaic` are gallery layouts; each installs `ombra-gallery`. Each example, from the [minimal lightbox](/docs/examples/minimal) on, installs from its own page.",
        },
      ],
    },
    {
      id: "registry",
      title: "Install by name: the @ombra registry",
      blocks: [
        {
          kind: "text",
          text: "The commands on this page name each item by its URL, which works in any project. To name items as `@ombra/<item>` instead, add the `@ombra` registry to your `components.json`:",
        },
        {
          kind: "code",
          lang: "json",
          title: "components.json",
          text: JSON.stringify({ registries: ombraRegistry }, null, 2),
        },
        {
          kind: "text",
          text: "Then every shadcn command takes the short name, and the shadcn MCP server can list, show and install Ombra items for your coding agent:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: [
            "npx shadcn add @ombra/ombra",
            "npx shadcn add @ombra/ombra-gallery",
            "npx shadcn search @ombra",
            "npx shadcn view @ombra/ombra-zoom",
          ].join("\n"),
        },
        {
          kind: "text",
          text: "`registries` merges with any other registries your project names. The items depend on each other by URL, so mixing the two forms in one project is fine.",
        },
      ],
    },
    behaviourCore,
    ...registryItems().map(itemSection),
    {
      id: "upgrading",
      title: "Upgrading",
      blocks: [
        {
          kind: "text",
          text: "Fixes to the behaviour arrive with `npm update @useombra/core`. For the copied files, every library file ends with a line naming the Ombra release and the item it came from. The [changelog](/docs/changelog) lists what each release changed, and the [upgrade guide](/docs/upgrading) shows how to review a newer release with `--diff` and take it into files you have edited.",
        },
      ],
    },
    {
      id: "next",
      title: "Next",
      blocks: [
        {
          kind: "text",
          text: "Build your first lightbox in the [Quick start](/docs/quick-start).",
        },
      ],
    },
  ],
};

export const quickStart: Guide = {
  slug: "quick-start",
  title: "Quick start",
  description:
    "Copy a prompt into your coding agent, or build the smallest working lightbox from the parts yourself: a grid of photos that open into a viewer you can swipe through and close.",
  sections: [
    {
      id: "with-your-agent",
      title: "With your agent",
      blocks: [
        {
          kind: "text",
          text: "Pick your framework, then copy this prompt into your coding agent. It checks the requirements, adds Ombra with your package manager, and adds a note to `AGENTS.md` on where Ombra's docs live.",
        },
        { kind: "prompt", prompt: setupPrompt },
        { kind: "text", text: "Then ask your agent to build a lightbox:" },
        { kind: "prompt", prompt: examplePrompt },
        {
          kind: "text",
          text: "The steps below are what the agent writes in a React project, if you would rather do it by hand. For Svelte, Vue, Solid or plain HTML, follow [Svelte and SvelteKit](/docs/svelte), [Vue and Nuxt](/docs/vue), [Solid](/docs/solid) or [HTML and Astro](/docs/web-components) instead.",
        },
      ],
    },
    {
      id: "install",
      title: "1. Install",
      blocks: [
        {
          kind: "text",
          text: "In a React project with shadcn set up (see [Installation](/docs/installation)), add the `ombra` item:",
        },
        { kind: "install", item: "ombra" },
      ],
    },
    {
      id: "photos",
      title: "2. List your photos",
      blocks: [
        {
          kind: "text",
          text: "Each photo needs a stable `id`, alt text, a file for the viewer and a smaller one for the grid, and its intrinsic `width` and `height`, so the viewer can fit it before the file loads. These point at files under `public/photos`; use your own.",
        },
        { kind: "file", file: "photos.ts", title: "app/photos.ts" },
      ],
    },
    {
      id: "lightbox",
      title: "3. Write the lightbox",
      blocks: [
        {
          kind: "text",
          text: "One component holds the grid and the viewer. Build it from the parts, from the outside in.",
        },
        {
          kind: "walk",
          file: "minimal-lightbox.tsx",
          title: "app/minimal-lightbox.tsx",
          steps: [
            {
              id: "lightbox-root",
              title: "Hold the state",
              text: "`OmbraRoot` knows which photo is open. `itemIds` lists the photos in the order the viewer moves through them.",
              from: "<OmbraRoot",
              to: "<OmbraRoot",
            },
            {
              id: "lightbox-triggers",
              title: "Make each thumbnail a trigger",
              text: "`OmbraTrigger` opens the photo its `itemId` names. The thumbnail needs a laid-out size and `object-fit`, so the morph has a box to start from.",
              from: "<OmbraTrigger",
              to: "</OmbraTrigger>",
            },
            {
              id: "lightbox-viewer",
              title: "Add the viewer",
              text: "`OmbraPortal` renders the backdrop and the dialog. `aria-label` on `OmbraContent` names the dialog, and the close button needs a label too. Ombra ships no visible text, so the words are yours.",
              from: "<OmbraPortal>",
              to: "</header>",
            },
            {
              id: "lightbox-slides",
              title: "Give every photo a slide",
              text: "Each slide's `itemId` matches a trigger's. That is how the viewer knows which thumbnail to close back onto.",
              from: "<OmbraSlides>",
              to: "</OmbraSlides>",
            },
          ],
        },
      ],
    },
    {
      id: "render",
      title: "4. Render it",
      blocks: [
        {
          kind: "text",
          text: "The parts are client components, so a Server Component page can render the lightbox as it is.",
        },
        { kind: "file", file: "quick-start-page.tsx", title: "app/page.tsx" },
        {
          kind: "text",
          text: "Press a photo, swipe or use the arrow keys, then close with the button, Escape, or a pull up or down. The demo at the top of the page is this code.",
        },
      ],
    },
    {
      id: "next",
      title: "Next",
      blocks: [
        {
          kind: "list",
          items: [
            "[Full gallery](/docs/examples/full-gallery): add zoom, previous and next, a counter and a thumbnail strip.",
            "[Recipes](/docs/recipes): start from a finished gallery or album instead.",
            "[Anatomy](/docs/anatomy) and the [API reference](/docs/api): every part and its props.",
          ],
        },
      ],
    },
  ],
};
