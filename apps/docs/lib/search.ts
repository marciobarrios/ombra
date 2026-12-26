import { guideBySlug } from "./guides";
import { listApiParts } from "./item-surface";
import { docsNavigation } from "./navigation";
import type { SearchEntry, SearchGroup } from "./search-match";

/** Sections every page of a kind has, which a search would only list over and over. */
const SKIPPED_SECTIONS = new Set(["next", "agent-prompt", "install", "source"]);

const API_PATH = "/docs/api";

/** The id an API part's heading carries: `OmbraZoomIn` becomes `ombra-zoom-in`. */
export function apiAnchor(name: string): string {
  return name.replaceAll(/(?<!^)([A-Z])/g, "-$1").toLowerCase();
}

function sectionsOf(path: string, pageTitle: string): SearchEntry[] {
  if (path === API_PATH) {
    return listApiParts().map((part) => ({
      path: `${API_PATH}#${apiAnchor(part.name)}`,
      title: part.name,
      context: pageTitle,
    }));
  }

  const guide = guideBySlug(path.slice("/docs/".length));

  return (guide?.sections ?? [])
    .filter((section) => !SKIPPED_SECTIONS.has(section.id))
    .map((section) => ({
      path: `${path}#${section.id}`,
      title: section.title,
      context: pageTitle,
    }));
}

/** Every docs page, grouped as the sidebar groups them, each followed by its sections. */
export function searchIndex(): readonly SearchGroup[] {
  return docsNavigation().map((group) => ({
    title: group.title,
    entries: group.entries.flatMap((entry) => [
      { path: entry.path, title: entry.title, context: entry.description },
      ...sectionsOf(entry.path, entry.title),
    ]),
  }));
}
