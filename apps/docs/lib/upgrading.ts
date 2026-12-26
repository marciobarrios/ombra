import { upgradePrompt } from "./agent-prompts";
import type { Guide, GuideSection } from "./guides";
import { documentedItems, libraryFiles } from "./install";
import { DOCS_ORIGIN } from "./origin";

/**
 * The upgrade guide and the changelog (MAR-89). Copied source has no package version, so each
 * library file ends with a line naming its release and item, and this changelog says what
 * each release changed, item by item.
 */

/** One release. The newest comes first, and its version is the root `package.json` version. */
export type Release = {
  version: string;
  /** ISO date, such as `2026-12-16`. */
  date: string;
  summary: string;
  /** Changes that need an edit in your project when you take this release. */
  breaking: readonly string[];
  /** What changed in each item: the files, and what about them. */
  items: readonly { item: string; files: readonly string[] | "every file"; change: string }[];
};

export const releases: readonly Release[] = [
  {
    version: "0.2.0",
    date: "2026-12-25",
    summary:
      "A finger can swipe and pull from a playing video, one viewer can serve a feed of galleries, and the behaviour core comes from npm as `@useombra/core`. Svelte and Vue have items of their own. Files you added between 16 and 25 December name 0.1.0 and may already have some of these changes, so check them with `--diff`.",
    breaking: [
      "The state, gestures, morphs and zoom engine are no longer copied: the parts import `@useombra/core`. If your own code imports one of those files, such as `./gallery-state`, import it from the package instead, as `@useombra/core/gallery-state`. Then delete the old copies, as the [upgrade guide](/docs/upgrading#core) describes. If you edited one, your edits stop applying unless you [copy the core](/docs/installation#core).",
      "`ombra-controls.tsx` no longer exports `navigateTo`, `stepFrom` and `viewerShortcut`, nor `use-zoom.ts` its tap constants and `loadZoomEngine`, nor `use-pull.ts` `loadPullEngine`. They were never documented, and only matter if your own code imports them.",
    ],
    items: [
      {
        item: "ombra",
        files: ["ombra-video.tsx"],
        change:
          "On touch, swipe sideways on a playing video to change slide, and pull it up or down to close. The seek bar only seeks, and a mouse drag stays with the controls. The pull needs `@useombra/core` 0.1.1, which adding the item brings.",
      },
      {
        item: "ombra",
        files: ["ombra-root.tsx", "ombra-trigger.tsx"],
        change:
          "One root can hold a gallery per message or post: a trigger takes a `payload`, `itemIds` can be a function of it, and `useOmbraPayload()` reads it. The root also takes `payload`, `defaultPayload` and `onPayloadChange`. Triggers no longer render each time the viewer changes.",
      },
      {
        item: "ombra",
        files: ["ombra-root.tsx", "ombra-viewer.tsx"],
        change:
          "`revealItem` brings back the trigger of a virtualized list, so the close lands on its thumbnail instead of fading.",
      },
      {
        item: "ombra",
        files: ["ombra-slides.tsx"],
        change:
          "Items added or removed while the viewer is open never move the photo on screen, even mid-swipe.",
      },
      {
        item: "ombra",
        files: ["ombra-controls.tsx", "ombra-history.tsx", "use-pull.ts"],
        change: "Import the core from npm. They work as before.",
      },
      {
        item: "ombra-zoom",
        files: ["use-zoom.ts"],
        change: "Imports the core from npm. It works as before.",
      },
      {
        item: "ombra-gallery",
        files: ["ombra-gallery.tsx"],
        change:
          "Imports the core from npm, and leaves the root's payload props out of its own, since it holds one gallery.",
      },
      {
        item: "ombra-album",
        files: ["ombra-album.tsx"],
        change: "Leaves the root's payload props out of its own, since it holds one gallery.",
      },
      {
        item: "ombra-core",
        files: "every file",
        change:
          "New: the core's source, for projects that copy it instead of installing the package. It brings `ombra-morph`, which the other items no longer install.",
      },
      {
        item: "svelte/ombra",
        files: ["ombra-video.svelte"],
        change: "The same swipe and pull on a playing video as in React.",
      },
      {
        item: "vue/ombra",
        files: ["ombra-video.vue"],
        change: "The same swipe and pull on a playing video as in React.",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-12-16",
    summary:
      "The first versioned release. Every library file now ends with one line naming the release and the item it came from, and the registry resolves by name as `@ombra/<item>`.",
    breaking: [
      "`ombra` no longer installs the recipes. If your project imports `OmbraGallery` or `OmbraAlbum`, add `ombra-gallery` or `ombra-album` when you take this release. The files keep their names and folder, and adding `ombra` again never deletes a recipe file you already have.",
    ],
    // `ombra-core` came later: this release shipped its files in `ombra` and `ombra-zoom`.
    items: documentedItems().map((item) => ({
      item: item.name,
      files: "every file",
      change: "Gains the version line.",
    })),
  },
];

/** `.tsx` files that hold behaviour rather than markup: keep them unchanged too. */
const BEHAVIOUR_TSX = new Set([
  "ombra-root.tsx",
  "ombra-viewer.tsx",
  "ombra-history.tsx",
  "ombra-slides.tsx",
  "ombra-video.tsx",
]);

/** The React layer's files, split into those you style and compose, and the wiring under them. */
const editable = libraryFiles.filter((file) => file.endsWith(".tsx") && !BEHAVIOUR_TSX.has(file));
const behaviourFiles = libraryFiles.filter((file) => !editable.includes(file));

function code(names: readonly string[]): string {
  return names.map((name) => `\`${name}\``).join(", ");
}

/** The last line of a file from the newest release, as `pnpm registry:stamp` writes it. */
export const versionLineExample = `// From Ombra ${releases[0]?.version}, item @ombra/ombra. Upgrade guide: ${DOCS_ORIGIN}/docs/upgrading`;

export const upgrading: Guide = {
  slug: "upgrading",
  title: "Upgrading",
  description:
    "Update the behaviour core from npm, find out which Ombra release your copied files came from, and take a newer one into files you have edited.",
  sections: [
    {
      id: "with-your-agent",
      title: "With your agent",
      blocks: [
        {
          kind: "text",
          text: "This page is for the React files. For the others, see Upgrading in the [Svelte](/docs/svelte#upgrading), the [Vue](/docs/vue#upgrading), the [Solid](/docs/solid#upgrading) or the [HTML and Astro](/docs/web-components#upgrading) guide.",
        },
        {
          kind: "text",
          text: "Commit your work, then copy this prompt into your coding agent. It takes the newest release, keeps the edits you made to Ombra's files, and asks before it deletes anything. The sections below are the same steps by hand.",
        },
        { kind: "prompt", prompt: upgradePrompt },
      ],
    },
    {
      id: "core",
      title: "Update the behaviour core",
      blocks: [
        {
          kind: "text",
          text: "The gestures, the morphs, zoom and the gallery's state are the npm package `@useombra/core`, with a version of its own. Update it like any other package:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npm update @useombra/core",
        },
        {
          kind: "list",
          items: [
            "`shadcn add` writes a caret range, such as `^0.1.0`, so an update takes fixes and never a breaking version. The [release notes](https://github.com/marciobarrios/ombra/releases) say what each version changed.",
            "A breaking version arrives with the copied files that need it: adding an item again raises the range. Add every Ombra item you use in the same go, so they all match it.",
            "If you [copied the core](/docs/installation#core), there is no package to update. Add `ombra-core` again and merge, as with the other files. Their last line names the core's version instead of an Ombra release.",
          ],
        },
        {
          kind: "text",
          text: "If you installed Ombra before the core was on npm, its files are in your `components/ombra` folder. Add your items again, as described below, and the parts import the package instead. `shadcn add` deletes nothing, so then remove the core's files, listed under [`ombra-core`](/docs/installation#ombra-core) and [`ombra-morph`](/docs/installation#ombra-morph), unless your own code imports one. The parts no longer use those files, so any edits you made to them stop applying. To keep them, [copy the core](/docs/installation#core) and merge your edits in.",
        },
      ],
    },
    {
      id: "version",
      title: "Which release your files are",
      blocks: [
        {
          kind: "text",
          text: "The React files are copied source, so there is no package version to read. Instead, every library file ends with one line that names the release and the item it came from:",
        },
        {
          kind: "code",
          lang: "tsx",
          title: "components/ombra/ombra-dialog.tsx, last line",
          text: versionLineExample,
        },
        {
          kind: "text",
          text: "Keep that line when you edit a file. The [changelog](/docs/changelog) lists what each release changed, item by item. A file whose version line names an older release has changes waiting for it; the docs examples carry none, because they are starting points to edit, not files to upgrade.",
        },
      ],
    },
    {
      id: "review",
      title: "Review the changes",
      blocks: [
        {
          kind: "text",
          text: "Commit your work first, so the upgrade is a diff of its own. Then ask shadcn what the newer release would change, without writing anything:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npx shadcn add @ombra/ombra --diff",
        },
        {
          kind: "text",
          text: "`@ombra/ombra` needs the `@ombra` registry in your `components.json` (see [Installation](/docs/installation#registry)). Without it, use the item's URL, such as `https://www.useombra.dev/r/ombra.json`, in its place.",
        },
        {
          kind: "list",
          items: [
            "`--diff` alone prints the first five files the item installs, its dependencies first, and says how many more there are. To see any other file, name it: `--diff ombra-viewer.tsx`.",
            "The [changelog](/docs/changelog) names the files each release changed, so run `--diff` on each of those. A file whose only change is its version line has nothing else waiting.",
            "Use the item your project started from. An item's dependencies come with it, so `@ombra/ombra-gallery` also covers the files of `ombra` and `ombra-zoom`.",
          ],
        },
      ],
    },
    {
      id: "apply",
      title: "Take the release",
      blocks: [
        {
          kind: "list",
          items: [
            "**Files you have not edited**: run the add command with `--overwrite`. shadcn replaces them, and the diff in version control is the release's change.",
            "**Files you have edited**: run it with `--overwrite` as well, then review the diff in version control. Keep the release's lines, put your own edits back over them, and commit. A merge tool that shows your last commit next to the new file makes this a three-way merge.",
            "Read the release's **Breaking changes** in the [changelog](/docs/changelog) before you run it. They say which edit your own code needs, such as adding an item that used to come with another.",
            "Adding an item again never deletes a file. A file a release no longer ships stays in your project until you remove it.",
          ],
        },
      ],
    },
    {
      id: "what-to-edit",
      title: "Which files to edit",
      blocks: [
        {
          kind: "text",
          text: "You can change any file, and every edit is yours to keep. Upgrades are easiest when your edits sit in the files meant for them.",
        },
        {
          kind: "list",
          items: [
            `**Edit freely**: the styled parts and the recipes, ${code(editable)}. Their markup, classes and copy are where a design changes, and a release seldom touches the same lines.`,
            `**Keep unchanged**: the files that connect the parts to the core, ${code(behaviourFiles)}. They wire up the state, the morphs, the gestures and zoom; a change there is easier to take from a release than to merge by hand. When you need different behaviour, [open an issue](https://github.com/marciobarrios/ombra/issues) or wrap the part instead.`,
          ],
        },
      ],
    },
  ],
};

function releaseSection(release: Release): GuideSection {
  const changes = release.items.map(
    ({ item, files, change }) =>
      `**\`${item}\`** (${files === "every file" ? "every file" : code(files)}): ${change}`,
  );

  return {
    id: `v${release.version.replaceAll(".", "-")}`,
    title: `${release.version} (${release.date})`,
    blocks: [
      { kind: "text", text: release.summary },
      { kind: "text", text: "**Breaking changes**" },
      { kind: "list", items: release.breaking.length > 0 ? release.breaking : ["None."] },
      { kind: "text", text: "**Changed files**" },
      { kind: "list", items: changes },
    ],
  };
}

export const changelog: Guide = {
  slug: "changelog",
  title: "Changelog",
  description:
    "What each Ombra release changed, item by item: the files it touched and the breaking changes in the public parts.",
  sections: [
    {
      id: "about",
      title: "Releases",
      blocks: [
        {
          kind: "text",
          text: "Each release names the files it changed in each item, so you can tell which of your copies have changes waiting. The [upgrade guide](/docs/upgrading) shows how to take a release into files you have edited.",
        },
      ],
    },
    ...releases.map(releaseSection),
  ],
};
