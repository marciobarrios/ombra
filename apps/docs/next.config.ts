import type { NextConfig } from "next";

// Always for the browser: the bench only renders there.
const svelteLoader = {
  loader: "svelte-loader",
  options: { compilerOptions: { generate: "client" } },
};

// The Vue bench's components (`/spike/vue`, MAR-772). See the loader for why it is not `vue-loader`.
const vueLoader = { loader: "./vue-sfc-loader.cjs", options: {} };

// Solid compiles JSX its own way. Its files name Solid's JSX types in a comment, which also tells
// them from React's.
const solidLoader = { loader: "./solid-loader.cjs", options: {} };

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  compiler: {
    // Vue's bundler build asks for these. The bench uses neither the Options API nor devtools.
    define: {
      __VUE_OPTIONS_API__: "false",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
    },
  },
  partialPrefetching: true,
  // The modal routes guide shows these route files. Next does not trace them by itself, because
  // the guide reads them by a path that leaves `examples`, and the server then answered 500.
  outputFileTracingIncludes: {
    "/docs/examples/*": ["./app/examples/modal-routes/**/*"],
    "/agent-md/docs/examples/*": ["./app/examples/modal-routes/**/*"],
  },
  async rewrites() {
    return [
      { source: "/docs.md", destination: "/agent-md/docs" },
      { source: "/docs/:item.md", destination: "/agent-md/docs/:item" },
      { source: "/docs/examples/:example.md", destination: "/agent-md/docs/examples/:example" },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // The Svelte bench (`/spike/svelte`, MAR-742) and the `.svelte` files UI SDK ships.
      // The first name must not end in `.svelte.js`, or the second rule compiles the output again.
      "*.svelte": { loaders: [svelteLoader], as: "*.compiled.js" },
      "*.svelte.js": { loaders: [svelteLoader], as: "*.js" },
      "*.vue": { loaders: [vueLoader], as: "*.ts" },
      "*.tsx": {
        condition: { content: /@jsxImportSource @solidjs\/web/ },
        loaders: [solidLoader],
        as: "*.compiled.ts",
      },
    },
  },
};

export default nextConfig;
