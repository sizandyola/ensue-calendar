import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Every component now has its own spec; this file keeps the demo pages themselves axe-clean.
const pages = ["scheduler", "scheduler-scout"];

for (const id of pages) {
  test.describe(`demo: ${id}`, () => {
    for (const theme of ["light", "dark"] as const) {
      test(`renders in ${theme} theme and passes axe (QA-4)`, async ({ page }) => {
        await page.goto(`/#/${id}`);
        await page.getByTestId("theme-select").selectOption(theme);

        const element = page.locator("ensue-scheduler");
        await expect(element.locator(".ec-root").first()).toHaveClass(new RegExp(`ec-theme-${theme}`));

        const results = await new AxeBuilder({ page }).include("ensue-scheduler").analyze();
        expect(results.violations).toEqual([]);
      });
    }
  });
}
