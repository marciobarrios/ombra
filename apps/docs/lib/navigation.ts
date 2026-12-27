import { images, largeGalleries, stateAndLifecycle, troubleshooting } from "./concern-guides";
import { exampleGroups } from "./example-catalog";
import { installation, introduction, quickStart } from "./getting-started";
import {
  anatomy,
  apiReference,
  exampleGuide,
  examplesIndex,
  guideMarkdownPath,
  guidePath,
  plannedExamples,
  recipes,
} from "./guides";
import type { Guide } from "./guides";
import { documentedItems } from "./install";
import { playground } from "./playground";
import { behaviour, styling } from "./styling-behaviour";
import { solid } from "./solid";
import { svelte } from "./svelte";
import { changelog, upgrading } from "./upgrading";
import { vue } from "./vue";
import { webComponents } from "./web-components";

/**
 * The docs pages in reading order, grouped as the sidebar, the docs index, `docs.md` and
 * `llms.txt` list them. A page that is in none of these groups is not linked from the docs.
 */
export type NavEntry = {
  /** The page path, such as `/docs/quick-start`. */
  path: string;
  markdown: string;
  title: string;
  description: string;
};

export type NavGroup = { id: string; title: string; entries: readonly NavEntry[] };

function guideEntry(guide: Guide | undefined): NavEntry {
  if (!guide) throw new Error("A docs group lists a guide that does not exist.");

  return {
    path: guidePath(guide),
    markdown: guideMarkdownPath(guide),
    title: guide.title,
    description: guide.description,
  };
}

export type NavSection = {
  id: string;
  title: string;
  /** Where the section's tab goes. */
  path: string;
  groups: readonly NavGroup[];
};

const sections: readonly NavSection[] = [
  {
    id: "start",
    title: "Start",
    path: guidePath(quickStart),
    groups: [
      {
        id: "getting-started",
        title: "Getting started",
        entries: [quickStart, introduction, installation].map(guideEntry),
      },
      {
        id: "frameworks",
        title: "Other frameworks",
        entries: [svelte, vue, solid, webComponents].map(guideEntry),
      },
      { id: "composition", title: "Composition", entries: [anatomy, recipes].map(guideEntry) },
      {
        id: "releases",
        title: "Releases",
        entries: [upgrading, changelog, plannedExamples].map(guideEntry),
      },
    ],
  },
  {
    id: "examples",
    title: "Examples",
    path: guidePath(examplesIndex),
    groups: [
      { id: "all-examples", title: "Overview", entries: [guideEntry(examplesIndex)] },
      ...exampleGroups.map((group) => ({
        id: group.id,
        title: group.title,
        entries: group.examples.map((name) => guideEntry(exampleGuide(name))),
      })),
    ],
  },
  {
    id: "guides",
    title: "Guides",
    path: guidePath(stateAndLifecycle),
    groups: [
      {
        id: "guides",
        title: "Guides",
        entries: [
          stateAndLifecycle,
          images,
          largeGalleries,
          styling,
          behaviour,
          playground,
          troubleshooting,
        ].map(guideEntry),
      },
    ],
  },
  {
    id: "api",
    title: "API",
    path: guidePath(apiReference),
    groups: [
      {
        id: "api-reference",
        title: "API reference",
        entries: [
          guideEntry(apiReference),
          ...documentedItems().map((item) => ({
            path: `/docs/${item.name}`,
            markdown: `/docs/${item.name}.md`,
            title: item.title,
            description: item.description,
          })),
        ],
      },
    ],
  },
];

/** The docs in the four sections the header's tabs name. The sidebar shows one at a time. */
export function docsSections(): readonly NavSection[] {
  return sections;
}

export function docsNavigation(): readonly NavGroup[] {
  return sections.flatMap((section) => section.groups);
}
