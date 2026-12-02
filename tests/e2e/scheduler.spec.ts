import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Scheduler in a real browser on the fixed fixture page (reference-apps/isolation). Needs `npm run build:core`.
const NOW = new Date(2026, 2, 11, 10, 15); // Wed Mar 11 2026, 10:15 → stable current-time line

async function open(page: Page, query = "") {
  await page.clock.setFixedTime(NOW);
  await page.goto(`/reference-apps/isolation/index.html${query}`);
  await expect(page.locator("#scheduler .ec-scheduler")).toBeVisible();
}
const scheduler = (page: Page) => page.locator("#scheduler");

test.describe("visual snapshots (TASKS 6.4–6.6, 6.12, 6.21, QA-3)", () => {
  const cases: Array<[string, string]> = [
    ["month", "?view=month"],
    ["month-weeknumbers-noweekend", "?view=month&weekNumbers=1&weekend=0"],
    ["week", "?view=week"],
    ["work-week", "?view=workWeek"],
    ["day-hours-slots", "?view=day&startHour=7&endHour=19&slots=4&workHours=08:00-16:00"],
    ["week-blocked", "?view=week&blocked=1"],
    ["agenda", "?view=agenda"],
    ["month-dark", "?view=month&theme=dark"],
    ["week-dark", "?view=week&theme=dark"],
  ];
  for (const [name, query] of cases) {
    test(name, async ({ page }) => {
      await open(page, query);
      await expect(scheduler(page)).toHaveScreenshot(`scheduler-${name}.png`, { maxDiffPixelRatio: 0.01 });
    });
  }
});

test.describe("host CSS isolation (TASKS 6.18, TH-3)", () => {
  for (const view of ["month", "week"]) {
    test(`scheduler ${view} looks the same under a hostile stylesheet`, async ({ page }) => {
      await open(page, `?view=${view}`);
      await expect(scheduler(page)).toHaveScreenshot(`isolation-${view}.png`, { maxDiffPixelRatio: 0.02 });
      await open(page, `?view=${view}&hostile=1`);
      await expect(scheduler(page)).toHaveScreenshot(`isolation-${view}.png`, { maxDiffPixelRatio: 0.02 });
    });
  }
  // Each picker on its own: the host's line-height may change the height of the host's own container.
  for (const tag of ["ensue-date-picker", "ensue-date-range-picker", "ensue-time-picker", "ensue-date-time-picker"]) {
    test(`${tag} looks the same under a hostile stylesheet`, async ({ page }) => {
      await open(page);
      await expect(page.locator(`#pickers ${tag} .ec-root`)).toHaveScreenshot(`isolation-${tag}.png`, {
        maxDiffPixelRatio: 0.02,
      });
      await open(page, "?hostile=1");
      await expect(page.locator(`#pickers ${tag} .ec-root`)).toHaveScreenshot(`isolation-${tag}.png`, {
        maxDiffPixelRatio: 0.02,
      });
    });
  }
});

test.describe("drag and drop with a real pointer (TASKS 6.11)", () => {
  test("mouse: move an event to another day/time", async ({ page }) => {
    await open(page, "?view=week");
    const chip = page.locator('#scheduler [data-event-id="3"]'); // Thu 13:00–16:00
    const target = page.locator('#scheduler [data-slot="2026-03-13T15:00"]');
    const from = (await chip.boundingBox())!;
    const to = (await target.boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + 5);
    await page.mouse.down();
    await page.mouse.move(to.x + 10, to.y + 5, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator("#last-request")).toContainText("updaterequest Field visit");
    await expect(page.locator("#scheduler .ec-quick-popup")).toHaveCount(0); // no popup after a drag
  });

  test("mouse: resize from the bottom edge", async ({ page }) => {
    await open(page, "?view=week");
    const handle = page.locator('#scheduler [data-event-id="3"] .ec-resize-handle');
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + 5, box.y + 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 5, box.y + 2 + 48, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator("#last-request")).toContainText("updaterequest Field visit");
  });

  test("touch: drag an event with a touch pointer", async ({ page }) => {
    await open(page, "?view=month");
    const chip = page.locator('#scheduler .ec-month-event[data-event-id="3"]');
    const target = page.locator('#scheduler .ec-month-cell[data-date="2026-03-19"]');
    const a = (await chip.boundingBox())!;
    const b = (await target.boundingBox())!;
    const fire = (type: string, x: number, y: number, el: string) =>
      page.evaluate(
        ([t, px, py, sel]) => {
          const node = sel === "window" ? window : document.querySelector(sel as string)!;
          node.dispatchEvent(
            new PointerEvent(t as string, {
              bubbles: true,
              clientX: px as number,
              clientY: py as number,
              pointerType: "touch",
              button: 0,
            }),
          );
        },
        [type, x, y, el] as const,
      );
    await fire("pointerdown", a.x + 5, a.y + 5, '#scheduler .ec-month-event[data-event-id="3"]');
    await fire("pointermove", a.x + 20, a.y + 20, "window");
    await fire("pointermove", b.x + 20, b.y + 40, "window");
    await fire("pointerup", b.x + 20, b.y + 40, "window");
    await expect(page.locator("#last-request")).toContainText("updaterequest Field visit");
  });

  test("drag-select creates through the quick popup", async ({ page }) => {
    await open(page, "?view=week");
    const a = (await page.locator('#scheduler [data-slot="2026-03-10T14:00"]').boundingBox())!;
    const b = (await page.locator('#scheduler [data-slot="2026-03-10T15:30"]').boundingBox())!;
    await page.mouse.move(a.x + 10, a.y + 5);
    await page.mouse.down();
    await page.mouse.move(b.x + 10, b.y + 5, { steps: 6 });
    await page.mouse.up();
    const popup = page.locator("#scheduler .ec-quick-popup");
    await expect(popup).toContainText("2:00 PM – 4:00 PM");
    await popup.getByRole("textbox").fill("Workshop");
    await popup.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#last-request")).toContainText("createrequest Workshop");
  });
});

test.describe("interactions and accessibility (TASKS 6.7–6.10, 6.13, 6.20)", () => {
  test("keyboard: Tab into the month grid, arrows, Enter creates, Esc closes", async ({ page }) => {
    await open(page, "?view=month");
    await page.locator("#scheduler .ec-month-cell[tabindex='0']").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    const popup = page.locator("#scheduler .ec-quick-popup");
    await expect(popup).toBeVisible();
    await expect(popup.getByRole("textbox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
    await expect(page.locator("#scheduler .ec-month-cell[data-date='2026-03-12']")).toBeFocused();
  });

  test("event popup → editor → save; delete with confirmation", async ({ page }) => {
    await open(page, "?view=week");
    await page.locator('#scheduler [data-event-id="1"]').click();
    await page.locator("#scheduler .ec-quick-popup").getByRole("button", { name: "Edit" }).click();
    const editor = page.locator("#scheduler dialog.ec-editor");
    await expect(editor).toBeVisible();
    await editor.locator('input[name="title"]').fill("Standup (moved)");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#last-request")).toContainText("updaterequest Standup (moved)");
    await page.locator('#scheduler [data-event-id="1"]').click();
    await page.locator("#scheduler .ec-quick-popup").getByRole("button", { name: "Delete" }).click();
    await page.locator("#scheduler dialog.ec-confirm").getByRole("button", { name: "Delete" }).click();
    await expect(page.locator("#last-request")).toContainText("deleterequest Standup");
  });

  test("tooltip on hover and focus", async ({ page }) => {
    await open(page, "?view=week");
    await page.evaluate(
      () => ((document.getElementById("scheduler") as unknown as { showTooltip: boolean }).showTooltip = true),
    );
    await page.locator('#scheduler [data-event-id="3"]').hover();
    await expect(page.locator("#scheduler .ec-tooltip")).toContainText("Field visit");
  });

  for (const view of ["month", "week", "day", "agenda"]) {
    for (const theme of ["light", "dark"]) {
      test(`axe: ${view} ${theme}`, async ({ page }) => {
        await open(page, `?view=${view}&theme=${theme}`);
        const results = await new AxeBuilder({ page }).include("#scheduler").analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }

  test("PF-2: 500 events render in Month and Week", async ({ page }) => {
    await open(page, "?view=month");
    const ms = await page.evaluate(async () => {
      const el = document.getElementById("scheduler") as unknown as { events: unknown[]; view: string };
      const many = Array.from({ length: 500 }, (_, i) => ({
        id: 1000 + i,
        title: `E${i}`,
        start: new Date(2026, 2, 1 + (i % 31), 6 + (i % 12)),
        end: new Date(2026, 2, 1 + (i % 31), 7 + (i % 12)),
      }));
      const t0 = performance.now();
      el.events = many;
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const month = performance.now() - t0;
      const t1 = performance.now();
      el.view = "week";
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      return { month, week: performance.now() - t1 };
    });
    console.info(`[PF-2] browser: month ${ms.month.toFixed(0)} ms, week ${ms.week.toFixed(0)} ms`);
    expect(ms.month).toBeLessThan(250);
    expect(ms.week).toBeLessThan(250);
  });
});
