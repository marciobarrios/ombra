import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: "../docs/public",
  plugins: [
    tailwindcss(),
    solid({
      ssr: true,
      start: { nodeServer: true, serverSetup: "./src/server-setup.ts" },
      // `vite build` compiles Solid for production, which drops its warnings. This keeps them.
      dev: true,
    }),
  ],
});
