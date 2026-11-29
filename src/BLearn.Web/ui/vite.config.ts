import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// The built UI is embedded in the blearn binary and served under /app/.
// In development, `npm run dev` serves it with hot reload and forwards /api to a running `blearn serve`.
export default defineConfig({
  base: "/app/",
  plugins: [svelte()],
  build: { outDir: "dist", emptyOutDir: true },
  server: {
    proxy: {
      "/api": { target: process.env.BLEARN_URL ?? "http://localhost:5170" },
    },
  },
});
