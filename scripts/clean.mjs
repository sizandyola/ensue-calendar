// Removes every build output (cross-platform replacement for `rm -rf`).
import { rmSync } from "node:fs";

for (const path of [
  "packages/core/dist",
  "packages/core/types",
  "packages/core/scss",
  "packages/web/dist",
  "packages/angular/dist",
  "packages/angular/src/lib/styles-content.ts",
  "dist-demo",
  "coverage",
  "test-results",
  "playwright-report",
  "reference-apps/.packs",
  "reference-apps/angular-standalone/dist",
  "reference-apps/angular-ngmodule/dist",
]) {
  rmSync(path, { recursive: true, force: true });
}
