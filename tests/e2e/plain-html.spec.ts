import { test, expect } from "@playwright/test";

// CO-1: the IIFE bundle works from a plain page with no bundler. Needs `npm run build:core` first.
test("IIFE bundle registers elements and exposes window.EnsueCalendar", async ({ page }) => {
  await page.goto("/reference-apps/plain-html/index.html");
  await expect(page.locator("ensue-date-picker .ec-root")).toHaveClass(/ec-theme-light/);
  await expect(page.locator("ensue-scheduler .ec-root")).toHaveClass(/ec-theme-dark/);
  await expect(page.locator("#api")).toHaveText("api:ok");
});
