// Bundle-size report (PRD PF-1). Measures what a consumer pays: each entry is re-bundled
// minified (shared chunks included), then gzipped. `--enforce` fails on budget overruns (TASKS 7.2).
import { build } from "vite";
import { gzipSync } from "node:zlib";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const KB = 1024;
const targets = [
  // [label, file, budget KB gz, externals]
  // Budgets include the shared Svelte runtime (~16 KB gz) and Floating UI (~7 KB gz), see PRD PF-1
  // (revised 2026-12-02 from the Phase 3 date picker measurement: 40.6 KB).
  ["core: date-picker", "packages/core/dist/date-picker.js", 45],
  ["core: date-range-picker", "packages/core/dist/date-range-picker.js", 55],
  ["core: time-picker", "packages/core/dist/time-picker.js", 45],
  ["core: date-time-picker", "packages/core/dist/date-time-picker.js", 52],
  ["core: scheduler", "packages/core/dist/scheduler.js", 125],
  ["core: IIFE (all)", "packages/core/dist/ensue-calendar.min.js", 180, null],
  ["web wrapper", "packages/web/dist/index.js", 5, [/^@ensue\//]],
  [
    "angular wrapper",
    "packages/angular/dist/fesm2022/ensue-calendar-angular.mjs",
    15,
    [/^@ensue\//, /^@angular\//, /^rxjs/, "tslib"],
  ],
];

async function gzSize(file, external = []) {
  if (external === null) return gzipSync(readFileSync(file)).length; // already a minified bundle
  const out = await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: true,
      lib: { entry: resolve(file), formats: ["es"], fileName: "entry" },
      rollupOptions: { external },
    },
  });
  const outputs = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
  return outputs.filter((o) => o.type === "chunk").reduce((sum, c) => sum + gzipSync(c.code).length, 0);
}

const enforce = process.argv.includes("--enforce");
let failed = false;
const rows = [];
for (const [label, file, budget, external = []] of targets) {
  if (!existsSync(file)) {
    rows.push({ label, size: "missing", budget: `${budget} KB`, status: "run npm run build" });
    failed = true;
    continue;
  }
  const size = await gzSize(file, external);
  const ok = size <= budget * KB;
  if (!ok) failed = true;
  rows.push({ label, size: `${(size / KB).toFixed(1)} KB`, budget: `${budget} KB`, status: ok ? "ok" : "OVER" });
}

console.table(rows);
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    "| Entry | gzip | Budget | Status |",
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r.label} | ${r.size} | ${r.budget} | ${r.status} |`),
  ];
  const { appendFileSync } = await import("node:fs");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Bundle size (PF-1)\n\n${md.join("\n")}\n`);
}
if (enforce && failed) process.exit(1);
