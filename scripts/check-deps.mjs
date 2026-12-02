// Release guard (PRD PK-4, PK-9):
//  1. published packages carry no runtime dependencies beyond the package chain (+ tslib for Angular);
//  2. every core dist file that registers a custom element is covered by `sideEffects`,
//     otherwise bundlers tree-shake the registration away.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const allowed = {
  "packages/core/package.json": [],
  "packages/web/package.json": ["@ensue/calendar-core"],
  "packages/angular/dist/package.json": ["@ensue/calendar-web", "tslib"],
};

const errors = [];
for (const [file, allow] of Object.entries(allowed)) {
  if (!existsSync(file)) {
    errors.push(`${file} not found — run \`npm run build\` first`);
    continue;
  }
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    if (!allow.includes(dep)) errors.push(`${pkg.name}: runtime dependency "${dep}" is not allowed (PK-4)`);
  }
}

const core = JSON.parse(readFileSync("packages/core/package.json", "utf8"));
const toRegex = (glob) =>
  new RegExp(
    "^" +
      glob
        .replace(/^\.\//, "")
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[^/]*") +
      "$",
  );
const patterns = core.sideEffects.map(toRegex);
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
for (const file of walk("packages/core/dist").filter((f) => f.endsWith(".js"))) {
  const rel = relative("packages/core", file).replaceAll("\\", "/");
  // Rolldown keeps a `// src/elements/<component>.ts` marker above each inlined module.
  const registers =
    /\/\/ src\/elements\/(date-picker|date-range-picker|time-picker|date-time-picker|scheduler)\.ts/.test(
      readFileSync(file, "utf8"),
    );
  if (registers && !patterns.some((p) => p.test(rel) || p.test(rel.split("/").pop()))) {
    errors.push(`@ensue/calendar-core: ${rel} registers elements but is not listed in "sideEffects" (PK-9)`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => `✖ ${e}`).join("\n"));
  process.exit(1);
}
console.log("✔ dependency and sideEffects checks passed");
