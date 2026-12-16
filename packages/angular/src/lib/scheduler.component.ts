import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  contentChild,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  output,
  PLATFORM_ID,
  type TemplateRef,
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import {
  Scheduler,
  type BlockedRange,
  type CalendarConfigInput,
  type CalendarEvent,
  type CalendarTheme,
  type EventCategory,
  type EventMapper,
  type RenderHook,
  type SchedulerEventMap,
  type SchedulerView,
} from "@ensue/calendar-web/api";
import { injectCalendarBridge } from "./bridge";
import { createTemplateHook } from "./template-hook";
import {
  EnsueCellPopupDirective,
  EnsueCellTemplateDirective,
  EnsueDateHeaderDirective,
  EnsueEditorDirective,
  EnsueEditorExtrasDirective,
  EnsueEventPopupDirective,
  EnsueEventTemplateDirective,
  EnsueToolbarDirective,
  EnsueTooltipDirective,
} from "./scheduler.directives";

/**
 * `<ensue-scheduler-ng>` — Angular scheduler (PRD WR-2, WR-4, WR-5, SC-1 – SC-20).
 *
 * ```html
 * <ensue-scheduler-ng [events]="occasions" [eventMapper]="toEvent" [(view)]="view" [(date)]="date"
 *     defaultView="month" (createRequest)="create($event)" (updateRequest)="update($event)"
 *     (deleteRequest)="remove($event)" (rangeChange)="load($event)">
 *   <ng-template ensueEventPopup let-event let-edit="edit" let-close="close">…</ng-template>
 *   <ng-template ensueEditorExtras let-draft let-update="update">…attachments…</ng-template>
 * </ensue-scheduler-ng>
 * ```
 *
 * The scheduler never stores events: persist the request, then update `[events]`.
 * Templates are change-detected with your app (zone.js or zoneless).
 */
@Component({
  selector: "ensue-scheduler-ng",
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "ensue-scheduler-ng", "[style.display]": '"block"', "[style.height]": "height()" },
})
export class EnsueSchedulerComponent {
  readonly events = input<unknown[]>([]);
  readonly eventMapper = input<EventMapper<never> | null>(null);
  /** Current view (two-way). `null` → `defaultView`. */
  readonly view = model<SchedulerView | null>(null);
  /** Date shown (two-way). `null` → today. */
  readonly date = model<Date | null>(null);
  readonly defaultView = input<SchedulerView>("week");
  readonly views = input<SchedulerView[]>(["day", "week", "workWeek", "month", "agenda"]);
  readonly workDays = input<number[]>([1, 2, 3, 4, 5]);
  readonly showWeekend = input(true, { transform: booleanAttribute });
  readonly showWeekNumber = input(false, { transform: booleanAttribute });
  readonly categories = input<EventCategory[]>([]);
  readonly startHour = input(0);
  readonly endHour = input(24);
  readonly workHours = input<{ start: string; end: string }>({ start: "09:00", end: "18:00" });
  /** Shade the time outside work hours in Week/Day (default true). */
  readonly highlightWorkHours = input(true, { transform: booleanAttribute });
  readonly timeScale = input<{ interval: number; slotCount: number }>({ interval: 60, slotCount: 2 });
  readonly agendaDays = input(7);
  readonly height = input("100%");
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly allowDragAndDrop = input(true, { transform: booleanAttribute });
  readonly allowResizing = input(true, { transform: booleanAttribute });
  readonly showTooltip = input(false, { transform: booleanAttribute });
  readonly minDate = input<Date | null>(null);
  readonly maxDate = input<Date | null>(null);
  readonly blocked = input<BlockedRange[]>([]);
  readonly dateTimeFormat = input<string>();
  readonly eventRendered = input<((event: CalendarEvent, element: HTMLElement) => void) | null>(null);
  readonly confirmDelete = input<((event: CalendarEvent) => boolean | Promise<boolean>) | null>(null);
  readonly showCellPopupIcon = input(true, { transform: booleanAttribute });
  readonly cellPopupDateText = input<
    ((context: { start: Date; end: Date; allDay: boolean; view: SchedulerView }) => string) | null
  >(null);
  readonly theme = input<CalendarTheme>("auto");
  readonly locale = input<string>();
  readonly firstDayOfWeek = input<number | "locale">();
  readonly labels = input<CalendarConfigInput["labels"]>();

  readonly cellClick = output<SchedulerEventMap["cellclick"]>();
  readonly eventClick = output<SchedulerEventMap["eventclick"]>();
  readonly createRequest = output<SchedulerEventMap["createrequest"]>();
  readonly updateRequest = output<SchedulerEventMap["updaterequest"]>();
  readonly deleteRequest = output<SchedulerEventMap["deleterequest"]>();
  /** Visible range for lazy loading (emitted initially and after every navigation). */
  readonly rangeChange = output<SchedulerEventMap["rangechange"]>();

  private readonly toolbarTpl = contentChild(EnsueToolbarDirective);
  private readonly cellPopupTpl = contentChild(EnsueCellPopupDirective);
  private readonly eventPopupTpl = contentChild(EnsueEventPopupDirective);
  private readonly editorTpl = contentChild(EnsueEditorDirective);
  private readonly editorExtrasTpl = contentChild(EnsueEditorExtrasDirective);
  private readonly eventTpl = contentChild(EnsueEventTemplateDirective);
  private readonly cellTpl = contentChild(EnsueCellTemplateDirective);
  private readonly dateHeaderTpl = contentChild(EnsueDateHeaderDirective);
  private readonly tooltipTpl = contentChild(EnsueTooltipDirective);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly bridge = injectCalendarBridge();
  private scheduler: Scheduler | null = null;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const { bridge } = this;
    // The element is created inside the host so it inherits the host's size.
    this.scheduler = bridge.outside(
      () =>
        new Scheduler({
          target: this.host,
          onCellClick: (d, e) => bridge.inside(() => this.forward(this.cellClick, d, e)),
          onEventClick: (d, e) => bridge.inside(() => this.forward(this.eventClick, d, e)),
          onCreateRequest: (d) => bridge.emit(this.createRequest, d),
          onUpdateRequest: (d) => bridge.emit(this.updateRequest, d),
          onDeleteRequest: (d) => bridge.emit(this.deleteRequest, d),
          onViewChange: ({ view }) => bridge.inside(() => this.view.set(view)),
          onDateChange: ({ date }) => bridge.inside(() => this.date.set(date)),
          onRangeChange: (d) => bridge.emit(this.rangeChange, d),
        }),
    );
    bridge.onDestroy(() => this.scheduler?.destroy());

    effect(() => {
      const options = {
        events: this.events(),
        eventMapper: this.eventMapper() as EventMapper | null,
        view: this.view(),
        date: this.date(),
        defaultView: this.defaultView(),
        views: this.views(),
        workDays: this.workDays(),
        showWeekend: this.showWeekend(),
        showWeekNumber: this.showWeekNumber(),
        categories: this.categories(),
        startHour: this.startHour(),
        endHour: this.endHour(),
        workHours: this.workHours(),
        highlightWorkHours: this.highlightWorkHours(),
        timeScale: this.timeScale(),
        agendaDays: this.agendaDays(),
        height: "100%",
        readonly: this.readonly(),
        allowDragAndDrop: this.allowDragAndDrop(),
        allowResizing: this.allowResizing(),
        showTooltip: this.showTooltip(),
        minDate: this.minDate(),
        maxDate: this.maxDate(),
        blocked: this.blocked(),
        dateTimeFormat: this.dateTimeFormat(),
        eventRendered: this.eventRendered(),
        confirmDelete: this.confirmDelete(),
        showCellPopupIcon: this.showCellPopupIcon(),
        cellPopupDateText: this.cellPopupDateText(),
        theme: this.theme(),
        locale: this.locale(),
        firstDayOfWeek: this.firstDayOfWeek(),
        labels: this.labels() as Record<string, unknown> | undefined,
      };
      bridge.outside(() => this.scheduler?.update(options));
    });

    // ng-template overrides → core render hooks (WR-5).
    effect(() => {
      const hook = <C extends object>(dir: { template: unknown } | undefined, implicit: (c: C) => unknown) => {
        if (!dir) return null;
        const render = createTemplateHook(dir.template as unknown as TemplateRef<object>, this.injector);
        return ((ctx: C, container: HTMLElement) =>
          render({ ...ctx, $implicit: implicit(ctx) }, container)) as RenderHook<C>;
      };
      const hooks = {
        toolbar: hook(this.toolbarTpl(), (c) => c),
        cellPopup: hook(this.cellPopupTpl(), (c) => c),
        eventPopup: hook(this.eventPopupTpl(), (c: { event: CalendarEvent }) => c.event),
        editor: hook(this.editorTpl(), (c: { event: CalendarEvent }) => c.event),
        editorExtras: hook(this.editorExtrasTpl(), (c: { event: CalendarEvent }) => c.event),
        event: hook(this.eventTpl(), (c: { event: CalendarEvent }) => c.event),
        cell: hook(this.cellTpl(), (c) => c),
        dateHeader: hook(this.dateHeaderTpl(), (c: { date: Date }) => c.date),
        tooltip: hook(this.tooltipTpl(), (c: { event: CalendarEvent }) => c.event),
      };
      bridge.outside(() => this.scheduler?.update(hooks as never));
    });
  }

  /** Previous (-1) or next (+1) period. */
  navigate(direction: -1 | 1): void {
    this.bridge.outside(() => this.scheduler?.navigate(direction));
  }

  goToDate(date: Date): void {
    this.bridge.outside(() => this.scheduler?.goToDate(date));
  }

  /** Forward a cancelable DOM event: calling `preventDefault()` on the payload's `event` cancels the popup. */
  private forward<T>(out: { emit(v: T): void }, detail: T, event: CustomEvent) {
    out.emit(Object.assign({}, detail, { preventDefault: () => event.preventDefault() }));
  }
}
