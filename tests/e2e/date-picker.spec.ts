import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// TASKS 3.1–3.4 in a real browser: popup, keyboard, typing, theme, axe.
test.beforeEach(async ({ page }) => {
  await page.goto("/#/date-picker");
});

test("basic: pick with the keyboard, value event, focus returns to the field", async ({ page }) => {
  const picker = page.getByTestId("dp-basic");
  const field = picker.getByRole("combobox");
  await field.focus();
  await page.keyboard.press("Enter");
  const dialog = picker.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(field).toBeFocused();
  await expect(page.getByTestId("dp-basic-value")).not.toHaveText("none");
});

test("drill-up to the decade and back", async ({ page }) => {
  const picker = page.getByTestId("dp-basic");
  await picker.getByRole("combobox").click();
  await picker.getByRole("button", { name: /Choose month and year/ }).click();
  await picker.getByRole("button", { name: /Choose year/ }).click();
  await picker.getByRole("button", { name: "2030" }).click();
  await picker.getByRole("button", { name: "June 2030" }).click();
  await expect(picker.getByRole("grid")).toHaveAccessibleName("June 2030");
});

test("typing with validation", async ({ page }) => {
  const picker = page.getByTestId("dp-typing");
  const field = picker.getByRole("combobox");
  await field.fill("not a date");
  await field.press("Enter");
  await expect(page.getByTestId("dp-typing-validity")).toContainText('"parse":true');
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("12/24/2026");
  await field.press("Tab");
  await expect(page.getByTestId("dp-typing-validity")).toContainText('"valid":true');
});

test("inside a form: native validity and submitted value", async ({ page }) => {
  const form = page.getByTestId("dp-form");
  await form.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByTestId("dp-form-result")).toHaveText("invalid");
  await form.getByRole("combobox").click();
  await form.getByRole("button", { name: "Today" }).click();
  await form.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByTestId("dp-form-result")).toHaveText(/^due=\d{4}-\d{2}-\d{2}$/);
});

for (const theme of ["light", "dark"] as const) {
  test(`axe, closed and open, ${theme} (QA-4)`, async ({ page }) => {
    await page.getByTestId("theme-select").selectOption(theme);
    expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
    await page.getByTestId("dp-basic").getByRole("combobox").click();
    expect((await new AxeBuilder({ page }).include("#page").analyze()).violations).toEqual([]);
  });
}
