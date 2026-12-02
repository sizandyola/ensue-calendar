import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { resolve } from "node:path";

const r = (p: string) => resolve(import.meta.dirname, p);

/** Per-component ESM entries (PRD PK-2). Keys become dist/<key>.js */
export const esmEntries = {
  index: r("src/entries/index.ts"),
  "date-picker": r("src/entries/date-picker.ts"),
  "date-range-picker": r("src/entries/date-range-picker.ts"),
  "time-picker": r("src/entries/time-picker.ts"),
  "date-time-picker": r("src/entries/date-time-picker.ts"),
  scheduler: r("src/entries/scheduler.ts"),
  presets: r("src/entries/presets.ts"),
  utils: r("src/entries/utils.ts"),
};

/** Modules whose top level calls `defineElement` (one per component). */
const ELEMENT_MODULE =
  /[\\/]src[\\/]elements[\\/](date-picker|date-range-picker|time-picker|date-time-picker|scheduler)\.ts$/;

export default defineConfig(({ command, mode }) => {
  // `npm run dev` / `npm run build:demo`: the demo playground (QA-5)
  if (command === "serve" || mode === "demo") {
    return {
      plugins: [svelte()],
      build: { outDir: "dist-demo", emptyOutDir: true },
    };
  }

  // `vite build --mode bundle`: script-tag bundles (IIFE + UMD) registering every element
  if (mode === "bundle") {
    return {
      plugins: [svelte()],
      build: {
        outDir: "packages/core/dist",
        emptyOutDir: false,
        cssCodeSplit: false,
        lib: {
          entry: r("src/entries/standalone.ts"),
          name: "EnsueCalendar",
          formats: ["iife", "umd"],
          cssFileName: "style",
          fileName: (format) => (format === "iife" ? "ensue-calendar.min.js" : "ensue-calendar.umd.js"),
        },
      },
    };
  }

  // `vite build`: ESM, one entry per component, shared Svelte/floating-ui chunks
  return {
    plugins: [svelte()],
    build: {
      outDir: "packages/core/dist",
      emptyOutDir: true,
      cssCodeSplit: false,
      lib: {
        entry: esmEntries,
        formats: ["es"],
        cssFileName: "style",
      },
      rollupOptions: {
        output: {
          entryFileNames: "[name].js",
          // Chunks that register custom elements go to elements/ so package.json `sideEffects`
          // can list them; everything else (Svelte runtime, utilities) stays tree-shakable.
          chunkFileNames: (chunk) =>
            chunk.moduleIds.some((id) => ELEMENT_MODULE.test(id))
              ? "elements/[name]-[hash].js"
              : "chunks/[name]-[hash].js",
        },
      },
    },
  };
});
