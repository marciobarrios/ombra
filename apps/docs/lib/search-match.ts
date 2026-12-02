/**
 * The docs search's entries and matching, with no server imports, so the search dialog can
 * filter in the browser.
 */

/** One thing the docs search can find: a page, a section of one, or a part in the API reference. */
export type SearchEntry = {
  /** The page path, with a `#section` for a section. Unique, so it doubles as the key. */
  path: string;
  title: string;
  /** The page a section belongs to, or the page's own description. */
  context: string;
};

export type SearchGroup = { title: string; entries: readonly SearchEntry[] };

/** Every word of the query appears in the entry's title or context, in any order and case. */
export function matchesSearch(entry: SearchEntry, query: string): boolean {
  const text = `${entry.title} ${entry.context}`.toLowerCase();

  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
