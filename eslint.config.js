import js from "@eslint/js";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import angular from "angular-eslint";
import prettier from "eslint-config-prettier";
import globals from "globals";
import svelteConfig from "./svelte.config.js";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "dist-demo/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
      "packages/core/types/**",
      "packages/core/scss/**",
      "packages/angular/src/lib/styles-content.ts",
      "reference-apps/**/.angular/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs["flat/recommended"],
  prettier,
  ...svelte.configs["flat/prettier"],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: { parserOptions: { parser: tseslint.parser, extraFileExtensions: [".svelte"], svelteConfig } },
    // TypeScript checks undefined names (incl. DOM types); typescript-eslint recommends disabling no-undef.
    rules: { "no-undef": "off" },
  },
  {
    files: ["packages/angular/src/**/*.ts", "reference-apps/**/src/**/*.ts"],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      "@angular-eslint/component-selector": [
        "error",
        { type: "element", prefix: ["ensue", "app"], style: "kebab-case" },
      ],
      "@angular-eslint/directive-selector": [
        "error",
        { type: "attribute", prefix: ["ensue", "app"], style: "camelCase" },
      ],
    },
  },
  {
    files: ["packages/angular/src/**/*.html", "reference-apps/**/src/**/*.html"],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {
      // Our components contain a labelable input (consumers can use the same option).
      "@angular-eslint/template/label-has-associated-control": [
        "error",
        {
          controlComponents: [
            "ensue-date-picker-ng",
            "ensue-date-range-picker-ng",
            "ensue-time-picker-ng",
            "ensue-date-time-picker-ng",
          ],
        },
      ],
    },
  },
);
