import { test, expect, type Locator, type Page } from "@playwright/test";

// TASKS 2.6 / PRD DP-7, CO-4, A11Y-3: the popup layer inside hostile containers.

async function expectFullyVisible(page: Page, popup: Locator) {
  const box = (await popup.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  // Not covered or clipped: the element at each corner region belongs to the popup.
  for (const [x, y] of [
    [box.x + 4, box.y + 4],
    [box.x + box.width - 4, box.y + box.height - 4],
    [box.x + box.width / 2, box.y + box.height / 2],
  ]) {
    const inside = await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py)?.closest(".ec-popup"), [
      x,
      y,
    ] as const);
    expect(inside, `point ${x},${y}`).toBe(true);
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/#/popup");
});

test("Material-style overlay dialog: popup escapes transform/overflow/z-index and is fully visible", async ({
  page,
}) => {
  await page.getByTestId("open-overlay").click();
  const trigger = page.getByTestId("trigger-overlay");
  await trigger.click();
  const popup = page.getByRole("dialog", { name: "Choose date" });
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("grid")).toBeVisible();
  await expectFullyVisible(page, popup);
  expect(await popup.evaluate((el) => el.matches(":popover-open"))).toBe(true);

  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(trigger).toBeFocused(); // focus restored
  await expect(page.getByTestId("overlay-pane")).toBeVisible(); // Esc did not close the overlay
});

test("native modal <dialog>: popup above the dialog; Esc closes popup first, then dialog", async ({ page }) => {
  await page.getByTestId("open-dialog").click();
  const dialog = page.getByTestId("native-dialog");
  await page.getByTestId("trigger-dialog").click();
  const popup = page.getByRole("dialog", { name: "Choose date" });
  await expectFullyVisible(page, popup);

  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("scroll container: popup follows the trigger on scroll and closes on outside click", async ({ page }) => {
  const scroller = page.getByTestId("scroller");
  const trigger = page.getByTestId("trigger-scroll");
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const popup = page.getByRole("dialog", { name: "Choose date" });
  await expectFullyVisible(page, popup);

  const before = (await popup.boundingBox())!.y;
  await scroller.evaluate((el) => el.scrollBy(0, 40));
  await expect.poll(async () => (await popup.boundingBox())!.y).not.toBe(before);

  await page.mouse.click(5, 5);
  await expect(popup).toBeHidden();
});

test("keyboard: focus starts in the grid, Tab is trapped, Enter selects", async ({ page }) => {
  await page.getByTestId("open-dialog").click();
  await page.getByTestId("trigger-dialog").click();
  const popup = page.getByRole("dialog", { name: "Choose date" });
  await expect(popup.locator(":focus")).toHaveCount(1);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  await expect(popup.locator(":focus")).toHaveCount(1); // still inside
  await popup.locator('button[tabindex="0"][data-date]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(popup).toBeHidden();
  await expect(page.getByTestId("picked")).not.toHaveText("—");
});
