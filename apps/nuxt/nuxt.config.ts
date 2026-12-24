import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  telemetry: false,
  css: ["~/../../docs/app/globals.css"],
  dir: { public: "../docs/public" },
  vite: {
    plugins: [tailwindcss()],
    // `nuxt build` compiles Vue for production, which drops its warnings. This keeps them.
    mode: "development",
  },
});
