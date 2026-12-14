/** Shared helpers for the scheduler views (PRD SC-4 – SC-6, SC-14, SC-16). */
import type { CalendarEvent, EventCategory, SchedulerView } from "../../lib/scheduler";

/** Context of the `toolbar` render hook (SC-2). */
export interface ToolbarContext {
  view: SchedulerView;
  date: Date;
  title: string;
  views: readonly SchedulerView[];
  previous: () => void;
  next: () => void;
  today: () => void;
  setView: (view: SchedulerView) => void;
  setDate: (date: Date) => void;
}

/** Context of the `event` render hook (SC-17). */
export interface EventHookContext {
  event: CalendarEvent;
  view: SchedulerView;
  timeText: string;
  /** Segment shown (a multi-day event appears in several segments). */
  start: Date;
  end: Date;
}

/** Context of the `cell` render hook (SC-17): a month day cell or a time slot. */
export interface CellHookContext {
  view: SchedulerView;
  start: Date;
  end: Date;
  allDay: boolean;
  isWorkHour: boolean;
}

/** Context of the `dateHeader` render hook (SC-17). */
export interface DateHeaderContext {
  view: SchedulerView;
  date: Date;
}
import type { ResolvedCalendarConfig } from "../../lib/config";
import { formatDate } from "../../lib/format/pattern";
import { isSameDay } from "../../lib/date/math";

/** Event colour: own colour → category colour → accent token. */
export function eventColor(event: CalendarEvent, categories: readonly EventCategory[]): string {
  if (event.color) return event.color;
  const cat = event.categoryId !== undefined ? categories.find((c) => c.id === event.categoryId) : undefined;
  return cat?.color ?? "var(--ec-color-accent)";
}

/** Readable text colour on a solid event colour: picked by contrast for hex colours, else the theme's on-accent. */
export function eventTextColor(color: string): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return "var(--ec-color-on-accent)";
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white vs with near-black (#1f2328, luminance ≈ 0.016)
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.066 ? "#ffffff" : "#1f2328";
}

/** Inline custom properties for an event element: colour and readable text colour (SC-14). */
export function eventStyle(event: CalendarEvent, categories: readonly EventCategory[]): string {
  const color = eventColor(event, categories);
  return `--ec-event-color: ${color}; --ec-event-text: ${eventTextColor(color)}`;
}

/** "9:00 AM – 10:30 AM" (same day) or with dates when the event spans days. */
export function eventTimeText(event: CalendarEvent, config: ResolvedCalendarConfig): string {
  if (event.allDay) return String(config.labels.allDay);
  const t = (d: Date) => formatDate(d, config.timeFormat, config.locale);
  if (isSameDay(event.start, event.end) || event.end.getTime() - event.start.getTime() <= 0) {
    return `${t(event.start)} – ${t(event.end)}`;
  }
  const dt = (d: Date) => formatDate(d, `${config.dateFormat} ${config.timeFormat}`, config.locale);
  return `${dt(event.start)} – ${dt(event.end)}`;
}

/**
 * Event popup / tooltip text: like `eventTimeText`, but a same-day timed event also shows its date
 * ("12/14/2026 1:00 AM – 6:30 AM"), as the Syncfusion quick popup did.
 */
export function eventDetailTimeText(event: CalendarEvent, config: ResolvedCalendarConfig): string {
  const text = eventTimeText(event, config);
  if (event.allDay || !isSameDay(event.start, event.end)) return text;
  return `${formatDate(event.start, config.dateFormat, config.locale)} ${text}`;
}

/** "HH:mm" or Date → minutes after midnight. */
export function toMinutes(value: unknown, fallback: number): number {
  if (value instanceof Date) return value.getHours() * 60 + value.getMinutes();
  if (typeof value === "string") {
    const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (m) return Math.min(1440, +m[1] * 60 + +m[2]);
  }
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.min(1440, value * 60));
  return fallback;
}

/** Context of the `editor` render hook (SC-8): replaces the whole editor content. */
export interface EditorContext {
  event: CalendarEvent;
  isNew: boolean;
  /** Emit `createrequest` / `updaterequest` with this event and close. */
  save: (event: CalendarEvent) => void;
  /** Ask to delete (confirmation first). */
  delete: () => void;
  cancel: () => void;
}

/** Context of the `editorExtras` render hook (SC-8): consumer fields inside the built-in editor. */
export interface EditorExtrasContext {
  event: CalendarEvent;
  isNew: boolean;
  /** Merge changes into the draft (e.g. `{ data: { ...ctx.event.data, attachments } }`). */
  update: (patch: Partial<CalendarEvent>) => void;
}

/** Context of the `cellPopup` render hook (SC-7). */
export interface CellPopupContext {
  view: SchedulerView;
  start: Date;
  end: Date;
  allDay: boolean;
  /** Emit `createrequest` for a new event with this title. */
  save: (title: string) => void;
  /** Open the full editor for a new event. */
  openEditor: (title?: string) => void;
  close: () => void;
}

/** Context of the `eventPopup` and `tooltip` render hooks (SC-7, SC-18). */
export interface EventPopupContext {
  event: CalendarEvent;
  timeText: string;
  readonly: boolean;
  edit: () => void;
  delete: () => void;
  close: () => void;
}
