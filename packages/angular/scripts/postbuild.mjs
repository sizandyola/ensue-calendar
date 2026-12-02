// Ships styles.css next to the FESM bundle and exposes it in the published package.json.
import { cpSync, readFileSync, writeFileSync } from "node:fs";

cpSync(new URL("../../core/dist/style.css", import.meta.url), new URL("../dist/styles.css", import.meta.url));

const pkgUrl = new URL("../dist/package.json", import.meta.url);
const pkg = JSON.parse(readFileSync(pkgUrl, "utf8"));
pkg.exports = { ...pkg.exports, "./styles.css": "./styles.css" };
// The entry imports @ensue/calendar-web for its side effects (element registration, CSS), so
// `sideEffects: false` (ng-packagr default) would let bundlers drop it.
delete pkg.sideEffects;
// The workspace package is private so `npm publish` can only ship dist/ (see root publish scripts).
delete pkg.private;
writeFileSync(pkgUrl, JSON.stringify(pkg, null, 2) + "\n");

cpSync(new URL("../README.md", import.meta.url), new URL("../dist/README.md", import.meta.url));
