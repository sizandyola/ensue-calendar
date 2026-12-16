import "../styles/tokens.css";
import "../styles/scheduler.css";
import Scheduler from "../components/scheduler/Scheduler.svelte";
import { defineCalendarElement, type PropSpec } from "./base";
import { coerceBlocked, SCHEDULER_VIEWS, type BlockedRange, type SchedulerView } from "../lib/scheduler";

const fn = { type: "function", default: null, attribute: false } as PropSpec<null>;
const viewList = (v: unknown) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,]+/) : []).filter((x): x is SchedulerView =>
    SCHEDULER_VIEWS.includes(x as SchedulerView),
  );
const intIn = (min: number, max: number, fallback: number) => (v: unknown) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

/**
 * <ensue-scheduler> (PRD SC-1 – SC-20). `events` and render hooks are properties; `views` accepts
 * `"day week month"` or a JSON array; `work-hours` / `time-scale` take JSON.
 */
export const tag = "ensue-scheduler";
export const Element = defineCalendarElement(tag, {
  component: Scheduler,
  props: {
    events: { type: "json", default: [], attribute: false, coerce: (v) => (Array.isArray(v) ? v : []) } as PropSpec<
      unknown[]
    >,
    eventMapper: fn,
    view: {
      type: "enum",
      default: null,
      values: [...SCHEDULER_VIEWS, null],
    } as PropSpec<SchedulerView | null>,
    defaultView: { type: "enum", default: "week", values: SCHEDULER_VIEWS } as PropSpec<SchedulerView>,
    views: {
      type: "json",
      default: [...SCHEDULER_VIEWS],
      coerce: (v) => (v === null || v === undefined ? [...SCHEDULER_VIEWS] : viewList(v)),
    } as PropSpec<SchedulerView[]>,
    date: { type: "date", default: null } as PropSpec<Date | null>,
    workDays: {
      type: "json",
      default: [1, 2, 3, 4, 5],
      coerce: (v) => {
        const arr = typeof v === "string" ? v.split(/[\s,]+/).map(Number) : v;
        return Array.isArray(arr)
          ? arr.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
          : [1, 2, 3, 4, 5];
      },
    } as PropSpec<number[]>,
    showWeekend: { type: "boolean", default: true },
    showWeekNumber: { type: "boolean", default: false },
    categories: {
      type: "json",
      default: [],
      coerce: (v) => (Array.isArray(v) ? v : typeof v === "string" ? safeJson(v, []) : []),
    } as PropSpec<unknown[]>,
    startHour: { type: "number", default: 0, coerce: intIn(0, 23, 0) } as PropSpec<number>,
    endHour: { type: "number", default: 24, coerce: intIn(1, 24, 24) } as PropSpec<number>,
    workHours: { type: "json", default: { start: "09:00", end: "18:00" } } as PropSpec<{ start: string; end: string }>,
    highlightWorkHours: { type: "boolean", default: true },
    timeScale: {
      type: "json",
      default: { interval: 60, slotCount: 2 },
      coerce: (v) => {
        const o = (typeof v === "string" ? safeJson(v, {}) : (v ?? {})) as { interval?: number; slotCount?: number };
        return { interval: intIn(5, 1440, 60)(o.interval), slotCount: intIn(1, 12, 2)(o.slotCount) };
      },
    } as PropSpec<{ interval: number; slotCount: number }>,
    agendaDays: { type: "number", default: 7, coerce: intIn(1, 90, 7) } as PropSpec<number>,
    height: { type: "string", default: "100%", coerce: (v) => (v ? String(v) : "100%") } as PropSpec<string>,
    readonly: { type: "boolean", default: false },
    dateTimeFormat: { type: "string", default: undefined } as PropSpec<string | undefined>,
    minDate: { type: "date", default: null } as PropSpec<Date | null>,
    maxDate: { type: "date", default: null } as PropSpec<Date | null>,
    toolbar: fn,
    event: fn,
    cell: fn,
    dateHeader: fn,
    eventRendered: fn,
    cellPopup: fn,
    cellPopupDateText: fn,
    showCellPopupIcon: { type: "boolean", default: true },
    eventPopup: fn,
    editor: fn,
    editorExtras: fn,
    tooltip: fn,
    showTooltip: { type: "boolean", default: false },
    allowDragAndDrop: { type: "boolean", default: true },
    allowResizing: { type: "boolean", default: true },
    blocked: {
      type: "json",
      default: [],
      coerce: (v) => coerceBlocked(typeof v === "string" ? safeJson(v, []) : v),
    } as PropSpec<BlockedRange[]>,
    confirmDelete: fn,
  },
  methods: { navigate: "navigate", goToDate: "goToDate", changeView: "changeView" },
});

function safeJson<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}
