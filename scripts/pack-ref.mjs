// Packs core, web and angular (from dist/) into reference-apps/.packs as stable file names,
// so the reference apps install them exactly like a consumer installing from the feed.
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve("reference-apps/.packs");
// Versions do not change between local builds, so npm would keep the previously installed tarballs.
for (const app of ["angular-standalone", "angular-ngmodule"]) {
  rmSync(resolve("reference-apps", app, "node_modules/@ensue"), { recursive: true, force: true });
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const [name, dir] of [
  ["core", "packages/core"],
  ["web", "packages/web"],
  ["angular", "packages/angular/dist"],
]) {
  const file = execFileSync(npm, ["pack", resolve(dir), "--pack-destination", out], {
    encoding: "utf8",
    shell: process.platform === "win32",
  })
    .trim()
    .split("\n")
    .pop();
  renameSync(resolve(out, file), resolve(out, `ensue-calendar-${name}.tgz`));
}
console.log(`Packed core, web, angular → ${out}`);
