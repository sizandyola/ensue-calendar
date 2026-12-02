// Declaration files must not carry side-effect CSS imports: consumers on TypeScript 6
// (noUncheckedSideEffectImports) would fail without their own `*.css` module declaration.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

for (const file of readdirSync("dist").filter((f) => f.endsWith(".d.ts"))) {
  const path = `dist/${file}`;
  const src = readFileSync(path, "utf8");
  const out = src.replace(/^import\s+["'][^"']+\.css["'];\r?\n/gm, "");
  if (out !== src) writeFileSync(path, out);
}
