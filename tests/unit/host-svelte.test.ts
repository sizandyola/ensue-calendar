import { render, fireEvent } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import "../../src/entries/index";
import Page from "../../demo/components/SchedulerPage.svelte";
import Scout from "../../demo/components/ScoutPage.svelte";
// Regression: elements connected while a host Svelte app renders must stay reactive (no flushSync in
// connectedCallback). Also covers the demo pages for the scheduler (TASKS 6.17, 6.23).
it("scheduler demo pages: CRUD and scout-web parity inside a host Svelte app", async () => {
  const errors: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation((...a) => errors.push(a));
  const { container } = render(Page, { theme: "light" });
  flushSync();
  await tick();
  const sch = container.querySelector("ensue-scheduler")!;
  await fireEvent.click(sch.querySelector('[data-event-id="1"]')!);
  flushSync();
  await tick();
  await fireEvent.click(
    [...sch.querySelectorAll(".ec-quick-popup button")].find((b) => b.textContent!.includes("Delete"))!,
  );
  flushSync();
  await tick();
  await fireEvent.click(sch.querySelector(".ec-confirm-delete")!);
  flushSync();
  await tick();
  expect(sch.querySelector('[data-event-id="1"]')).toBeNull();
  expect(container.querySelector('[data-testid="scheduler-log"]')!.textContent).toContain("deleted");
  const s2 = render(Scout, { theme: "dark" });
  flushSync();
  await tick();
  const scout = s2.container.querySelector("ensue-scheduler")!;
  expect(scout.querySelector(".ec-scheduler")!.getAttribute("data-view")).toBe("month");
  await fireEvent.click(scout.querySelector('[data-event-id="3"]')!);
  flushSync();
  await tick();
  expect(scout.querySelector(".scout-popup img")).not.toBeNull();
  await fireEvent.click(scout.querySelector('[data-act="edit"]')!);
  flushSync();
  await tick();
  expect(scout.querySelector("dialog.ec-editor .scout-files")).not.toBeNull();
  expect((scout.querySelector("dialog.ec-editor ensue-date-time-picker input") as HTMLInputElement).value).toMatch(
    /^\d\d\/\d\d\/\d{4} \d\d:\d\d [AP]M$/,
  );
  expect(errors).toEqual([]);
});
