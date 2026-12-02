// Copies non-bundled core assets into packages/core (Sass helper, TH-4).
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("packages/core/scss", { recursive: true });
cpSync("src/styles/_theme.scss", "packages/core/scss/_theme.scss");
