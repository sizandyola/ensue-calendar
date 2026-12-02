import { defineConfig, devices } from "@playwright/test";

// Optional: point at a locally installed Chromium (e.g. where `npx playwright install` cannot download).
const launchOptions = process.env.PW_CHROMIUM_PATH
  ? { executablePath: process.env.PW_CHROMIUM_PATH, args: ["--no-sandbox"] }
  : undefined;

// Smoke tests for the Angular reference apps (TASKS 1.11). Run after `npm run ref`.
const apps = [
  { name: "angular-standalone", port: 4301 },
  { name: "angular-ngmodule", port: 4302 },
];

export default defineConfig({
  testDir: "./tests/e2e-ref",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"]] : "list",
  webServer: apps.map(({ name, port }) => ({
    command: `node scripts/serve-static.mjs reference-apps/${name}/dist/browser ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  })),
  projects: apps.map(({ name, port }) => ({
    name,
    use: { ...devices["Desktop Chrome"], launchOptions, baseURL: `http://127.0.0.1:${port}` },
  })),
});
