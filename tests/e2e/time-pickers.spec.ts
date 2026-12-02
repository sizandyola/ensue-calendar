import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// TASKS 5.1–5.3 in a real browser.
test("time picker: keyboard in the listbox, Enter selects, focus returns", async ({ page }) => {
  await page.goto("/#/time-picker");
  const picker = page.getByTestId("tp-basic");
  const field = picker.getByRole("combobox");
  await field.focus();
  await page.keyboard.press("Enter");
  const list = picker.getByRole("listbox");
  await expect(list).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Enter");
  await expect(list).toBeHidden();
  await expect(field).toHaveValue("1:00 AM");
  await expect(field).toBeFocused();
});

test("time picker: typing with validation", async ({ page }) => {
  await page.goto("/#/time-picker");
  const field = page.getByTestId("tp-typing").getByRole("combobox");
  await field.fill("25:00");
  await field.press("Enter");
  await expect(page.getByTestId("tp-typing-validity")).toContainText('"parse":true');
  await field.fill("4:15 pm");
  await field.press("Enter");
  await expect(page.getByTestId("tp-typing-validity")).toContainText('"valid":true');
});

test("date-time picker: day then time commits", async ({ page }) => {
  await page.goto("/#/date-time-picker");
  const picker = page.getByTestId("dtp-basic");
  await picker.getByRole("combobox").click();
  await picker.locator('button[data-date][tabindex="0"]').click();
  await expect(picker.getByRole("listbox")).toBeFocused();
  await picker.locator('[data-time="16:30"]').click();
  await expect(picker.getByRole("combobox")).toHaveValue(/04:30 PM$/);
});

for (const id of ["time-picker", "date-time-picker"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`${id}: axe closed and open, ${theme} (QA-4)`, async ({ page }) => {
      await page.goto(`/#/${id}`);
      await page.getByTestId("theme-select").selectOption(theme);
      expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
      await page.locator("#page [role=combobox]").first().click();
      expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
    });
  }
}
