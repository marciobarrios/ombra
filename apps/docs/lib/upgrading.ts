import type { Guide, GuideSection } from "./guides";
import { documentedItems, registryItems } from "./install";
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

function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** The library's files, split into those you style and compose, and the behaviour under them. */
const libraryFiles = registryItems().flatMap((item) =>
  item.files.map((file) => fileName(file.path)),
);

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
    "Find out which Ombra release your copied files came from, review what a newer one changes, and take it into files you have edited.",
  sections: [
    {
      id: "version",
      title: "Which release you have",
      blocks: [
        {
          kind: "text",
          text: "Ombra is copied source, so there is no package version to read. Instead, every library file ends with one line that names the release and the item it came from:",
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
            "Use the item your project started from. An item's dependencies come with it, so `@ombra/ombra-gallery` also covers the files of `ombra`, `ombra-core`, `ombra-morph` and `ombra-zoom`.",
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
            `**Keep unchanged**: the behaviour under the parts, ${code(behaviourFiles)}. They run the state, the morphs, the gestures and zoom; a change there is easier to take from a release than to merge by hand. When you need different behaviour, [open an issue](https://github.com/marciobarrios/ombra/issues) or wrap the part instead.`,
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
