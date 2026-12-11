import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves a project site from /<repo-name>/. The deploy workflow
// sets BASE_PATH from the repository name; the fallback is used locally.
export default defineConfig({
  base: process.env.BASE_PATH ?? "/big-tech-stock-risk/",
  plugins: [react()],
  // Recharts is most of the bundle (~200 kB gzipped); fine for a single-page report.
  build: { chunkSizeWarningLimit: 800 },
});
