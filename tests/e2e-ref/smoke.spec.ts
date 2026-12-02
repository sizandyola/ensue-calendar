import { test, expect } from "@playwright/test";

test("app boots, elements render, theme binding updates in place", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.locator("#api")).toHaveText("api:ok");

  const picker = page.locator("app-root > ensue-date-picker .ec-root"); // the raw element, not the components
  await expect(picker).toHaveClass(/ec-theme-light/);
  await expect(page.locator("style#ensue-calendar-styles")).toHaveCount(1); // WR-8 auto-injection

  await page.getByRole("button", { name: /Theme/ }).click();
  await expect(picker).toHaveClass(/ec-theme-dark/);
  await expect(page.locator("app-root > ensue-scheduler > .ec-root")).toHaveClass(/ec-theme-dark/);

  expect(errors).toEqual([]);
});

test("ng-template renders through a core render hook and stays change-detected (WR-5, TASKS 2.10)", async ({
  page,
}) => {
  await page.goto("/");
  const content = page.locator("#hook-host .hook-content");
  await expect(content).toHaveText("Hook 0");
  await page.locator("#hook-host .hook-button").click();
  await expect(content).toHaveText("Hook 1");
});

test("provideEnsueCalendar sets labels (WR-6)", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "angular-ngmodule") {
    await expect(page.locator("#label")).toHaveText("Hoy");
  } else {
    await expect(page.locator("#label")).toHaveText("Today");
    await page.getByRole("button", { name: /Language/ }).click(); // Signal labels switch at runtime
    await expect(page.locator("#label")).toHaveText("Hoy");
  }
});

test.describe("ensue-date-picker-ng (WR-2 – WR-4, TASKS 3.6)", () => {
  test("reactive form: required, programmatic value, pick, touched, min error", async ({ page }) => {
    await page.goto("/");
    const field = page.locator("#reactive input");
    await expect(page.locator("#reactive-status")).toHaveText("INVALID untouched");
    await page.locator("#set-reactive").click();
    await expect(field).toHaveValue("1/15/2026");
    await expect(page.locator("#reactive-status")).toHaveText("VALID untouched");
    await field.click();
    await page.locator('#reactive button[data-date="2026-01-20"]').click();
    await expect(page.locator("#reactive-value")).toHaveText("2026-1-20");
    await expect(page.locator("#reactive-status")).toHaveText("VALID touched");
    await field.click();
    await expect(page.locator('#reactive button[data-date="2026-01-05"]')).toHaveAttribute("aria-disabled", "true");
  });

  test("template-driven ngModel with typing", async ({ page }) => {
    await page.goto("/");
    const field = page.locator("#ngmodel input");
    await field.fill("3/4/2026");
    await field.press("Enter");
    await expect(page.locator("#ngmodel-value")).toHaveText("2026-3-4");
  });

  test("[(value)] two-way binding", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#signal input")).toHaveValue("2/2/2026");
    await page.locator("#signal input").click();
    await page.locator('#signal button[data-date="2026-02-10"]').click();
    await expect(page.locator("#signal-value")).toHaveText("2026-2-10");
  });
});

test.describe("ensue-date-range-picker-ng (WR-2 – WR-4, TASKS 4.7)", () => {
  test("reactive form with tuple values, open on focus, preset", async ({ page }) => {
    await page.goto("/");
    await page.locator("#range-reactive input").focus();
    await page.locator('#range-reactive button[data-preset="last-24-hours"]').click();
    await expect(page.locator("#range-reactive input")).toHaveValue("Last 24 Hours");
    await expect(page.locator("#range-reactive-value")).not.toHaveText("none");
  });

  test("[(value)] + [(presetId)] + (rangeChange): custom then preset", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#range-bound input")).toHaveValue("3/1/2026 – 3/31/2026");
    await page.locator("#range-bound input").click();
    await page.locator('#range-bound button[data-date="2026-03-05"]').click();
    await page.locator('#range-bound button[data-date="2026-03-09"]').click();
    await page.locator("#range-bound").getByRole("button", { name: "Apply" }).click();
    await expect(page.locator("#range-bound-value")).toHaveText("2026-3-5 0:00 → 2026-3-9 23:59 | custom | custom");
    await page.locator("#range-bound input").click();
    await page.locator('#range-bound button[data-preset="today"]').click();
    await expect(page.locator("#range-bound-value")).toContainText("| today | preset");
  });
});

test.describe("ensue-time-picker-ng / ensue-date-time-picker-ng (TASKS 5.5)", () => {
  test("time picker in a reactive form with min", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#time-value")).toContainText("INVALID");
    await page.locator("#time input").click();
    await expect(page.locator('#time [data-time="08:45"]')).toHaveAttribute("aria-disabled", "true");
    await page.locator('#time [data-time="09:15"]').click();
    await expect(page.locator("#time-value")).toContainText("9:15 VALID");
  });

  test("date-time picker with ngModel: typing and picking", async ({ page }) => {
    await page.goto("/");
    const field = page.locator("#when input");
    await expect(field).toHaveValue(/^03\/05\/2026 02:30 (PM|p\.\sm\.)$/); // the NgModule app uses es-ES
    await field.fill("03/06/2026 09:00 am");
    await field.press("Enter");
    await expect(page.locator("#when-value")).toHaveText("2026-3-6 9:00");
    await field.press("Alt+ArrowDown");
    await page.locator('#when button[data-date="2026-03-10"]').click();
    await page.locator('#when [data-time="16:00"]').click();
    await expect(page.locator("#when-value")).toHaveText("2026-3-10 16:00");
  });
});

test.describe("ensue-scheduler-ng (TASKS 6.16)", () => {
  test("ng-template popup and editor extras; CRUD through outputs; [(view)]", async ({ page }) => {
    await page.goto("/");
    const scheduler = page.locator("#scheduler ensue-scheduler");
    await expect(scheduler.locator(".ec-scheduler")).toHaveAttribute("data-view", "month");
    await scheduler.locator('[data-event-id="1"]').click();
    const popup = scheduler.locator(".custom-popup");
    await expect(popup).toContainText("Field visit");
    await expect(popup.locator("img")).toHaveAttribute("src", "field.png");
    await popup.getByRole("button", { name: "Edit" }).click();
    const editor = scheduler.locator("dialog.ec-editor");
    await editor.locator(".attach").click();
    await expect(editor.locator(".attach")).toContainText("attached.png");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#sched-state")).toHaveText("month | 1 | updated attached.png");
    await scheduler.locator('.ec-toolbar-view[data-view="week"]').click();
    await expect(page.locator("#sched-state")).toContainText("week |");
  });
});
