import { tick } from "svelte";
import { fireEvent, render } from "@testing-library/svelte";
import CalendarGrid from "../../src/components/ui/CalendarGrid.svelte";
import { resolveCalendarConfig } from "../../src/lib/config";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const config = resolveCalendarConfig();

function setup(props: Record<string, unknown> = {}) {
  const onselect = vi.fn();
  const onpreview = vi.fn();
  const utils = render(CalendarGrid, {
    config,
    month: at(2026, 3, 1),
    today: at(2026, 3, 5),
    onselect,
    onpreview,
    ...props,
  });
  const day = (key: string) => utils.container.querySelector<HTMLButtonElement>(`button[data-date="${key}"]`)!;
  const focused = () => (document.activeElement as HTMLElement).dataset.date;
  const press = async (key: string, shiftKey = false) => {
    await fireEvent.keyDown(document.activeElement!, { key, shiftKey });
    await tick();
  };
  return { ...utils, day, focused, press, onselect, onpreview };
}

describe("CalendarGrid (A11Y-1 – A11Y-4)", () => {
  it("is an ARIA grid labelled by the month title with full weekday names", () => {
    const { getByRole, getAllByRole } = setup();
    const grid = getByRole("grid", { name: "March 2026" });
    expect(grid).toBeInTheDocument();
    expect(getAllByRole("columnheader")[0]).toHaveAttribute("abbr", "Sunday");
    expect(getAllByRole("gridcell")).toHaveLength(42);
  });

  it("has exactly one tab stop: today when nothing is selected", () => {
    const { container, day } = setup();
    expect(container.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    expect(day("2026-03-05")).toHaveAttribute("tabindex", "0");
    expect(day("2026-03-05")).toHaveAttribute("aria-current", "date");
    expect(day("2026-03-05")).toHaveAccessibleName("Thursday, March 5, 2026");
  });

  it("prefers the selected day as tab stop and marks it selected", () => {
    const { day } = setup({ selected: at(2026, 3, 20) });
    expect(day("2026-03-20")).toHaveAttribute("tabindex", "0");
    expect(day("2026-03-20").closest("td")).toHaveAttribute("aria-selected", "true");
  });

  it("moves focus with arrows, Home/End and PageUp/PageDown, changing month when needed", async () => {
    const { day, focused, press, getByRole, container } = setup();
    day("2026-03-05").focus();
    await press("ArrowRight");
    expect(focused()).toBe("2026-03-06");
    await press("ArrowDown");
    expect(focused()).toBe("2026-03-13");
    await press("Home");
    expect(focused()).toBe("2026-03-08");
    await press("End");
    expect(focused()).toBe("2026-03-14");
    await press("ArrowUp");
    await press("ArrowUp");
    expect(focused()).toBe("2026-02-28");
    expect(getByRole("grid", { name: "February 2026" })).toBeInTheDocument();
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent("February 2026"); // A11Y-4
    await press("PageDown");
    expect(focused()).toBe("2026-03-28");
    await press("PageUp", true);
    expect(focused()).toBe("2025-03-28");
    await press("PageDown", true);
    await press("ArrowLeft");
    expect(focused()).toBe("2026-03-27");
  });

  it("swaps Left/Right in RTL", async () => {
    const { day, focused, press } = setup({ rtl: true });
    day("2026-03-05").focus();
    await press("ArrowLeft");
    expect(focused()).toBe("2026-03-06");
  });

  it("selects with click and Enter/Space (native button), but not disabled days", async () => {
    const { day, onselect } = setup({ min: at(2026, 3, 4), dateFilter: (d: Date) => d.getDate() !== 10 });
    await fireEvent.click(day("2026-03-12"));
    expect(onselect).toHaveBeenCalledWith(at(2026, 3, 12));
    expect(day("2026-03-03")).toHaveAttribute("aria-disabled", "true");
    await fireEvent.click(day("2026-03-03"));
    await fireEvent.click(day("2026-03-10"));
    expect(onselect).toHaveBeenCalledTimes(1);
  });

  it("keeps focus moving through disabled days (APG) without selecting them", async () => {
    const { day, focused, press } = setup({ max: at(2026, 3, 5) });
    day("2026-03-05").focus();
    await press("ArrowRight");
    expect(focused()).toBe("2026-03-06");
  });

  it("navigates months with the header buttons", async () => {
    const { getByRole } = setup();
    await fireEvent.click(getByRole("button", { name: "Next month" }));
    expect(getByRole("grid", { name: "April 2026" })).toBeInTheDocument();
    await fireEvent.click(getByRole("button", { name: "Previous month" }));
    await fireEvent.click(getByRole("button", { name: "Previous month" }));
    expect(getByRole("grid", { name: "February 2026" })).toBeInTheDocument();
  });

  it("can hide navigation buttons (two-month range layout)", () => {
    const { queryByRole } = setup({ showPrev: false });
    expect(queryByRole("button", { name: "Previous month" })).toBeNull();
    expect(queryByRole("button", { name: "Next month" })).not.toBeNull();
  });

  it("shows a title button for drill-up when ontitleclick is set (DP-5)", async () => {
    const ontitleclick = vi.fn();
    const { getByRole } = setup({ ontitleclick });
    await fireEvent.click(getByRole("button", { name: /March 2026, Choose month and year/ }));
    expect(ontitleclick).toHaveBeenCalled();
  });

  it("previews a range on hover and keyboard focus while only the start is set (RP-2)", async () => {
    const { day, onpreview, press } = setup({ rangeStart: at(2026, 3, 10) });
    await fireEvent.pointerEnter(day("2026-03-13"));
    expect(onpreview).toHaveBeenLastCalledWith(at(2026, 3, 13));
    expect(day("2026-03-12").closest("td")).toHaveClass("ec-day-in-range", "ec-day-preview");
    day("2026-03-13").focus();
    await press("ArrowRight");
    expect(onpreview).toHaveBeenLastCalledWith(at(2026, 3, 14));
  });

  it("uses label and locale overrides", () => {
    const es = resolveCalendarConfig({ locale: "es-ES", labels: { nextMonth: "Mes siguiente" } });
    const { getByRole } = setup({ config: es });
    expect(getByRole("button", { name: "Mes siguiente" })).toBeInTheDocument();
    expect(getByRole("grid", { name: "marzo de 2026" })).toBeInTheDocument();
  });

  it("can hide outside days", () => {
    const { container } = setup({ showOutsideDays: false, month: at(2026, 4, 1) });
    expect(container.querySelector('button[data-date="2026-03-29"]')).toBeNull();
  });
});
