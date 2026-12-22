import type { NextConfig } from "next";

// Always for the browser: the bench only renders there.
const svelteLoader = {
  loader: "svelte-loader",
  options: { compilerOptions: { generate: "client" } },
};

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
    },
  },
};

export default nextConfig;
