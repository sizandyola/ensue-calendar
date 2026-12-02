import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const id of ["tokens", "i18n", "popup", "calendar-grid"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`foundation page ${id} passes axe in ${theme} (QA-4)`, async ({ page }) => {
      await page.goto(`/#/${id}`);
      await page.getByTestId("theme-select").selectOption(theme);
      const results = await new AxeBuilder({ page }).include("#page").analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test("runtime language switch re-renders labels, grid and presets (TASKS 2.3)", async ({ page }) => {
  await page.goto("/#/i18n");
  const stage = page.getByTestId("i18n");
  await expect(stage.getByRole("button", { name: "Next month" })).toBeVisible();
  await expect(page.getByTestId("preset-labels")).toContainText("Last 24 Hours");
  await stage.getByRole("radio", { name: "es" }).check();
  await expect(stage.getByRole("button", { name: "Mes siguiente" })).toBeVisible();
  await expect(page.getByTestId("preset-labels")).toContainText("Últimas 24 horas");
  await expect(stage.getByRole("columnheader").first()).toHaveAttribute("abbr", "lunes"); // Monday first
});

test("calendar grid: keyboard selection in a real browser (A11Y-2)", async ({ page }) => {
  await page.goto("/#/calendar-grid");
  const grid = page.getByRole("grid");
  await grid.locator('button[tabindex="0"]').focus();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("grid-value")).not.toContainText("—");
});
