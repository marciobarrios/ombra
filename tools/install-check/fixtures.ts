/**
 * The consumer projects the install matrix adds every Ombra item to. Each mirrors a pinned
 * scaffold (create-next-app, create-vite, React Router's default template) after
 * `shadcn init`, with exact versions so a run never floats to a new release. Bump them on
 * purpose, together with the template version named beside each fixture.
 *
 * Every fixture also turns on the strict compiler options a consumer may use, which Ombra
 * must tolerate: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and
 * `verbatimModuleSyntax`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** What the consumer's config files hold. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { [key: string]: JsonValue };

export type Fixture = {
  label: string;
  /**
   * The folder the project's `@/` or `~/` alias points at. Ombra's files land in its
   * `components` folder, through the `components` alias, and Next.js pages under it.
   */
  src: string;
  /**
   * A Next.js App Router project: items that need `next` install here, with their pages, and the
   * examples page is a Server Component, so every client boundary in the items must hold.
   */
  next: boolean;
  /** Where the generated page that renders every installed example goes. */
  entry: string;
  write: (dir: string) => void;
  /** Typecheck, production build and lint (where the template has one), in this order. */
  commands: readonly (readonly string[])[];
  /** Serves the production build on `127.0.0.1:<port>`, for the browser smoke test. */
  serve: (port: number) => readonly string[];
};

/** Options every fixture adds to its template's tsconfig. */
const strict = {
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  verbatimModuleSyntax: true,
} as const;

const react = { react: "19.3.1", "react-dom": "19.3.1" } as const;
const reactTypes = { "@types/react": "19.3.3", "@types/react-dom": "19.3.0" } as const;

function writer(dir: string) {
  const text = (file: string, value: string) => {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), value);
  };

  return {
    text,
    json: (file: string, value: JsonValue) => text(file, `${JSON.stringify(value, null, 2)}\n`),
  };
}

type Aliases = { components: string; utils: string; ui: string; lib: string; hooks: string };

const defaultAliases: Aliases = {
  components: "@/components",
  utils: "@/lib/utils",
  ui: "@/components/ui",
  lib: "@/lib",
  hooks: "@/hooks",
};

/**
 * The theme `shadcn init` writes into the CSS file with the neutral base color, trimmed to the
 * tokens: without it, utilities such as `text-muted-foreground` in the examples generate nothing.
 */
const shadcnTheme = `@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
}

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
`;

/** `components.json` as `shadcn init -p nova` writes it, with the base's style. */
function componentsJson(options: { style: string; rsc: boolean; css: string; aliases?: Aliases }) {
  return {
    $schema: "https://ui.shadcn.com/schema.json",
    style: options.style,
    rsc: options.rsc,
    tsx: true,
    tailwind: {
      config: "",
      css: options.css,
      baseColor: "neutral",
      cssVariables: true,
      prefix: "",
    },
    iconLibrary: "lucide",
    aliases: options.aliases ?? defaultAliases,
  };
}

/**
 * create-next-app 16.5.1, `--ts --tailwind --eslint --app`, with or without `--src-dir`. Its
 * ESLint config turns on the React Compiler rules as errors, which Ombra's files must pass.
 */
function nextApp(src: "" | "src"): Fixture {
  const app = path.join(src, "app");

  return {
    label: src ? "Next.js 16 App Router with src/" : "Next.js 16 App Router",
    src,
    next: true,
    entry: path.join(src, "ombra-examples.tsx"),
    write(dir) {
      const { text, json } = writer(dir);

      json("package.json", {
        name: "ombra-next",
        private: true,
        scripts: { build: "next build", lint: "eslint" },
        dependencies: { next: "16.5.1", ...react },
        devDependencies: {
          "@tailwindcss/postcss": "4.3.5",
          "@types/node": "20.19.43",
          ...reactTypes,
          eslint: "10.17.0",
          "eslint-config-next": "16.5.1",
          tailwindcss: "4.3.5",
          typescript: "5.9.3",
        },
      });
      json(
        "components.json",
        componentsJson({ style: "base-nova", rsc: true, css: `${app}/globals.css` }),
      );
      json("tsconfig.json", {
        compilerOptions: {
          target: "ES2017",
          lib: ["dom", "dom.iterable", "esnext"],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: "esnext",
          moduleResolution: "bundler",
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: "react-jsx",
          incremental: true,
          plugins: [{ name: "next" }],
          paths: { "@/*": [src ? "./src/*" : "./*"] },
          ...strict,
        },
        include: [
          "next-env.d.ts",
          "**/*.ts",
          "**/*.tsx",
          ".next/types/**/*.ts",
          ".next/dev/types/**/*.ts",
          "**/*.mts",
        ],
        exclude: ["node_modules"],
      });
      text(
        "eslint.config.mjs",
        `import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
`,
      );
      text("postcss.config.mjs", 'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
      text(
        "next.config.ts",
        'import type { NextConfig } from "next";\n\nexport default {} satisfies NextConfig;\n',
      );
      text(`${app}/globals.css`, shadcnTheme);
      // The template's layout loads Geist from Google Fonts, which would make the build fetch it.
      text(
        `${app}/layout.tsx`,
        `import "./globals.css";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`,
      );
      text(
        `${app}/page.tsx`,
        `import { OmbraExamples } from "../ombra-examples";

export default function Home() {
  return <OmbraExamples />;
}
`,
      );
    },
    commands: [
      ["npx", "next", "typegen"],
      ["npx", "tsc", "--noEmit"],
      ["npx", "next", "build"],
      ["npx", "eslint"],
    ],
    serve: (port) => ["npx", "next", "start", "-H", "127.0.0.1", "-p", String(port)],
  };
}

/** create-vite 9.4.1's `react-ts` template, set up as shadcn's Vite guide says. */
function viteApp(options: {
  label: string;
  style?: string;
  dependencies?: Record<string, string>;
  aliases?: Aliases;
  paths?: Record<string, readonly string[]>;
}): Fixture {
  const paths = options.paths ?? { "@/*": ["./src/*"] };

  // `"@/*": ["./src/*"]` becomes `"@": path.resolve(import.meta.dirname, "src")`.
  const alias = Object.entries(paths)
    .map(([key, [target = ""]]) => {
      const folder = target.slice(2, -2);

      return `"${key.slice(0, -2)}": path.resolve(import.meta.dirname, "${folder}")`;
    })
    .join(", ");

  return {
    label: options.label,
    src: "src",
    next: false,
    entry: "src/ombra-examples.tsx",
    write(dir) {
      const { text, json } = writer(dir);

      json("package.json", {
        name: "ombra-vite",
        private: true,
        type: "module",
        scripts: { build: "tsc -b && vite build", lint: "oxlint" },
        dependencies: { ...react, ...options.dependencies },
        devDependencies: {
          "@tailwindcss/vite": "4.3.5",
          "@types/node": "26.6.12",
          ...reactTypes,
          "@vitejs/plugin-react": "6.3.1",
          oxlint: "1.98.0",
          tailwindcss: "4.3.5",
          typescript: "7.0.2",
          vite: "8.4.3",
        },
      });
      json(
        "components.json",
        componentsJson({
          style: options.style ?? "base-nova",
          rsc: false,
          css: "src/index.css",
          ...(options.aliases && { aliases: options.aliases }),
        }),
      );
      json("tsconfig.json", {
        files: [],
        references: [{ path: "./tsconfig.app.json" }, { path: "./tsconfig.node.json" }],
        compilerOptions: { paths },
      });
      json("tsconfig.app.json", {
        compilerOptions: {
          tsBuildInfoFile: "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
          target: "es2023",
          lib: ["ES2023", "DOM"],
          module: "esnext",
          types: ["vite/client"],
          allowArbitraryExtensions: true,
          skipLibCheck: true,
          moduleResolution: "bundler",
          allowImportingTsExtensions: true,
          moduleDetection: "force",
          noEmit: true,
          jsx: "react-jsx",
          strict: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          erasableSyntaxOnly: true,
          noFallthroughCasesInSwitch: true,
          paths,
          ...strict,
        },
        include: ["src"],
      });
      json("tsconfig.node.json", {
        compilerOptions: {
          tsBuildInfoFile: "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
          target: "es2023",
          lib: ["ES2023"],
          module: "esnext",
          types: ["node"],
          skipLibCheck: true,
          moduleResolution: "bundler",
          allowImportingTsExtensions: true,
          verbatimModuleSyntax: true,
          moduleDetection: "force",
          noEmit: true,
          strict: true,
        },
        include: ["vite.config.ts"],
      });
      text(
        "vite.config.ts",
        `import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { ${alias} } },
});
`,
      );
      // The template's _gitignore, trimmed: oxlint skips what git ignores.
      text(".gitignore", "node_modules\ndist\n*.local\n");
      json(".oxlintrc.json", {
        plugins: ["react", "typescript", "oxc"],
        rules: {
          "react/rules-of-hooks": "error",
          "react/only-export-components": ["warn", { allowConstantExport: true }],
        },
      });
      text(
        "index.html",
        `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ombra</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
      );
      text("src/index.css", shadcnTheme);
      text(
        "src/main.tsx",
        `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { OmbraExamples } from "./ombra-examples";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <OmbraExamples />
  </StrictMode>,
);
`,
      );
    },
    commands: [
      ["npx", "tsc", "-b"],
      ["npx", "vite", "build"],
      ["npx", "oxlint"],
    ],
    serve: (port) => [
      "npx",
      "vite",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
  };
}

/**
 * React Router 8.5.4's `default` template in framework mode, set up as shadcn's React Router
 * guide says: the `~/` alias points at `app/`, so Ombra's files must land in `app/components`.
 */
function reactRouterApp(): Fixture {
  return {
    label: "React Router 8 framework mode",
    src: "app",
    next: false,
    entry: "app/ombra-examples.tsx",
    write(dir) {
      const { text, json } = writer(dir);

      json("package.json", {
        name: "ombra-react-router",
        private: true,
        type: "module",
        scripts: { build: "react-router build", typecheck: "react-router typegen && tsc" },
        dependencies: {
          "@react-router/node": "8.5.4",
          "@react-router/serve": "8.5.4",
          isbot: "5.2.5",
          ...react,
          "react-router": "8.5.4",
        },
        devDependencies: {
          "@react-router/dev": "8.5.4",
          "@tailwindcss/vite": "4.3.5",
          "@types/node": "22.20.8",
          ...reactTypes,
          tailwindcss: "4.3.5",
          typescript: "5.9.3",
          vite: "8.4.3",
        },
      });
      json(
        "components.json",
        componentsJson({
          style: "base-nova",
          rsc: false,
          css: "app/app.css",
          aliases: {
            components: "~/components",
            utils: "~/lib/utils",
            ui: "~/components/ui",
            lib: "~/lib",
            hooks: "~/hooks",
          },
        }),
      );
      json("tsconfig.json", {
        include: ["**/*", "**/.server/**/*", "**/.client/**/*", ".react-router/types/**/*"],
        compilerOptions: {
          lib: ["DOM", "DOM.Iterable", "ES2022"],
          types: ["node", "vite/client"],
          target: "ES2022",
          module: "ES2022",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          rootDirs: [".", "./.react-router/types"],
          paths: { "~/*": ["./app/*"] },
          esModuleInterop: true,
          noEmit: true,
          resolveJsonModule: true,
          skipLibCheck: true,
          strict: true,
          ...strict,
        },
      });
      text(
        "react-router.config.ts",
        'import type { Config } from "@react-router/dev/config";\n\nexport default { ssr: true } satisfies Config;\n',
      );
      text(
        "vite.config.ts",
        `import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
});
`,
      );
      text(".gitignore", ".DS_Store\n.env\n/node_modules/\n.react-router/\n/build/\n");
      text("app/app.css", '@import "tailwindcss";\n');
      // The template's root, without its Google Fonts links and error boundary.
      text(
        "app/root.tsx",
        `import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import "./app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}
`,
      );
      text(
        "app/routes.ts",
        'import { type RouteConfig, index } from "@react-router/dev/routes";\n\nexport default [index("routes/home.tsx")] satisfies RouteConfig;\n',
      );
      text(
        "app/routes/home.tsx",
        `import { OmbraExamples } from "../ombra-examples";

export default function Home() {
  return <OmbraExamples />;
}
`,
      );
    },
    commands: [
      ["npx", "react-router", "typegen"],
      ["npx", "tsc"],
      ["npx", "react-router", "build"],
    ],
    // react-router-serve reads its host and port from the environment.
    serve: (port) => [
      "env",
      "HOST=127.0.0.1",
      `PORT=${port}`,
      "npx",
      "react-router-serve",
      "./build/server/index.js",
    ],
  };
}

export const fixtures = {
  next: nextApp(""),
  "next-src": nextApp("src"),
  vite: viteApp({ label: "Vite + React 19" }),
  // No `@/` alias at all, and ui outside components: shadcn must rewrite every `@/` import in
  // the items to `~/`, or `tsc` cannot resolve it.
  "custom-aliases": viteApp({
    label: "Vite with custom aliases (~/ only, ~/ui)",
    aliases: {
      components: "~/components",
      utils: "~/lib/utils",
      ui: "~/ui",
      lib: "~/lib",
      hooks: "~/hooks",
    },
    paths: { "~/*": ["./src/*"] },
  }),
  radix: viteApp({
    label: "Vite on shadcn's Radix base",
    style: "radix-nova",
    dependencies: { "radix-ui": "1.8.4" },
  }),
  "react-router": reactRouterApp(),
} as const satisfies Record<string, Fixture>;

export type FixtureName = keyof typeof fixtures;

export function isFixtureName(name: string): name is FixtureName {
  return Object.hasOwn(fixtures, name);
}
