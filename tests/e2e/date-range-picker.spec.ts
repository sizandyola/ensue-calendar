import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// TASKS 4.1–4.4 in a real browser.
test.beforeEach(async ({ page }) => {
  await page.goto("/#/date-range-picker");
});

test("open on focus, choose a preset: exact range, label in field, opens on the list next time", async ({ page }) => {
  const picker = page.getByTestId("drp-presets");
  const field = picker.getByRole("combobox");
  await field.focus();
  const dialog = picker.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Last 24 Hours" }).click();
  await expect(dialog).toBeHidden();
  await expect(field).toHaveValue("Last 24 Hours");
  await expect(page.getByTestId("drp-presets-id")).toHaveText("last-24-hours");
  await expect(page.getByTestId("drp-presets-source")).toHaveText("preset");
  await field.click();
  await expect(dialog.getByRole("button", { name: "Last 24 Hours" })).toBeFocused();
  await expect(dialog.getByRole("grid")).toHaveCount(0);
});

test("custom range with the keyboard across two months, Apply", async ({ page }) => {
  const picker = page.getByTestId("drp-presets");
  await picker.getByRole("combobox").click();
  const dialog = picker.getByRole("dialog");
  await expect(dialog.getByRole("grid")).toHaveCount(2);
  await page.keyboard.press("Enter"); // start = focused day
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown"); // into the next month
  await page.keyboard.press("Enter");
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("drp-presets-source")).toHaveText("custom");
  await expect(page.getByTestId("drp-presets-id")).toHaveText("—");
});

test("hover preview and Cancel keeps the old value", async ({ page }) => {
  const picker = page.getByTestId("drp-custom");
  await picker.getByRole("combobox").click();
  const days = picker.locator("button[data-date]:not([aria-disabled])");
  await days.nth(10).click();
  await days.nth(14).hover();
  await expect(picker.locator(".ec-day-preview").first()).toBeVisible();
  await picker.getByRole("button", { name: "Cancel" }).click();
  await expect(picker.getByRole("combobox")).toHaveValue("");
});

for (const theme of ["light", "dark"] as const) {
  test(`axe, closed and open, ${theme} (QA-4)`, async ({ page }) => {
    await page.getByTestId("theme-select").selectOption(theme);
    expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
    await page.getByTestId("drp-custom").getByRole("combobox").click();
    expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
  });
}
