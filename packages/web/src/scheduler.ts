/**
 * `Scheduler` — class API for `<ensue-scheduler>` (PRD WR-1, SC-1 – SC-20).
 *
 * ```ts
 * const scheduler = new Scheduler({
 *   target: "#calendar",
 *   events: occasions,
 *   eventMapper: (o) => ({ id: o.id, title: o.name, start: o.from, end: o.to, data: o }),
 *   defaultView: "month",
 *   onCreateRequest: async ({ event }) => scheduler.setEvents(await api.create(event)),
 *   onUpdateRequest: async ({ event }) => scheduler.setEvents(await api.update(event)),
 *   onDeleteRequest: async ({ event }) => scheduler.setEvents(await api.remove(event)),
 *   onRangeChange: ({ start, end }) => load(start, end),
 * });
 * ```
 * Render hooks (`eventPopup`, `editorExtras`, …) are plain functions `(context, container) => cleanup?`.
 */
import type { EnsueSchedulerElement, SchedulerEventMap } from "@ensue/calendar-core";
import { CalendarComponent, type BaseOptions } from "./base";

type ElementOptions = Partial<Omit<EnsueSchedulerElement, keyof HTMLElement | "navigate" | "goToDate" | "changeView">>;

export interface SchedulerOptions extends ElementOptions {
  onCellClick?: (detail: SchedulerEventMap["cellclick"], event: CustomEvent) => void;
  onEventClick?: (detail: SchedulerEventMap["eventclick"], event: CustomEvent) => void;
  onCreateRequest?: (detail: SchedulerEventMap["createrequest"]) => void;
  onUpdateRequest?: (detail: SchedulerEventMap["updaterequest"]) => void;
  onDeleteRequest?: (detail: SchedulerEventMap["deleterequest"]) => void;
  onViewChange?: (detail: SchedulerEventMap["viewchange"]) => void;
  onDateChange?: (detail: SchedulerEventMap["datechange"]) => void;
  onRangeChange?: (detail: SchedulerEventMap["rangechange"]) => void;
}

export class Scheduler extends CalendarComponent<SchedulerOptions> {
  declare readonly element: EnsueSchedulerElement;

  constructor(options: SchedulerOptions & BaseOptions) {
    super(
      "ensue-scheduler",
      {
        onCellClick: "cellclick",
        onEventClick: "eventclick",
        onCreateRequest: "createrequest",
        onUpdateRequest: "updaterequest",
        onDeleteRequest: "deleterequest",
        onViewChange: "viewchange",
        onDateChange: "datechange",
        onRangeChange: "rangechange",
      },
      options,
    );
  }

  /** Replace the events (after your API saved a change). */
  setEvents(events: unknown[]): void {
    this.update({ events });
  }

  getView() {
    return (
      this.get<EnsueSchedulerElement["view"]>("view") ?? this.get<EnsueSchedulerElement["defaultView"]>("defaultView")
    );
  }

  getDate(): Date {
    return this.get<Date | null>("date") ?? new Date();
  }

  /** Previous (-1) or next (+1) period. */
  navigate(direction: -1 | 1): void {
    this.call("navigate", direction);
  }

  goToDate(date: Date): void {
    this.call("goToDate", date);
  }

  changeView(view: NonNullable<EnsueSchedulerElement["view"]>): void {
    this.call("changeView", view);
  }
}
