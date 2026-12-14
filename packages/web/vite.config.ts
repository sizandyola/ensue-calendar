import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    lib: {
      entry: {
        index: resolve(import.meta.dirname, "src/index.ts"),
        api: resolve(import.meta.dirname, "src/api.ts"),
        presets: resolve(import.meta.dirname, "src/presets.ts"),
      },
      formats: ["es", "cjs"],
      fileName: (format, name) => `${name}.${format === "es" ? "js" : "cjs"}`,
    },
    rollupOptions: {
      // Upstream package stays external (PRD PK-3)
      external: [/^@ensue\/calendar-core(\/.*)?$/],
    },
  },
});
