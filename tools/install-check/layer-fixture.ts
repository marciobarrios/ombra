/** What the Solid, Svelte and Vue projects of the install matrix share. */

/** A project that a layer's items install into. Paths are from the project's root. */
export type LayerFixture = {
  label: string;
  /** The folder that holds the project's own source and its global CSS. */
  source: string;
  /** Where the project's `components` alias points. */
  components: string;
  /** Where the docs' examples go, for the page to import. */
  examples: string;
  /** The file of the page that renders the galleries, and its source. */
  entry: string;
  page: string;
  /** Adapts an example's source to the project, such as to another name for its alias. */
  example?: (source: string) => string;
  /** The folder the site serves files from. */
  assets: string;
  write: (dir: string) => void;
  /** Typecheck, then production build. */
  commands: readonly (readonly string[])[];
  /** Serves the build. */
  serve: (port: number) => readonly string[];
};

/** Serves a Vite or SvelteKit build. */
export const vitePreview = (port: number): readonly string[] => [
  "npx",
  "vite",
  "preview",
  "--host",
  "127.0.0.1",
  "--port",
  String(port),
  "--strictPort",
];
