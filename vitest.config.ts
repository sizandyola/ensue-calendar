import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Date tests run in a zone with DST so spring-forward / fall-back cases are real (QA-2).
// Forced (not ??=) so results do not depend on the machine; try another zone with EC_TEST_TZ=Europe/London.
process.env.TZ = process.env.EC_TEST_TZ ?? "America/New_York";

export default defineConfig({
  plugins: [svelte()],
  resolve: { conditions: ["browser"] },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,svelte}", "packages/web/src/**/*.ts"],
      exclude: ["src/**/*.d.ts", "src/entries/**"],
      reporter: ["text", "html", "json-summary"],
      // QA-1: ≥ 90 % on DOM-free utilities, ≥ 80 % overall
      thresholds: {
        lines: 80,
        "src/lib/**": { lines: 90 },
      },
    },
  },
});
