import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  type ElementRef,
  inject,
  Injector,
  provideZonelessChangeDetection,
  signal,
  type TemplateRef,
  viewChild,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import {
  createTemplateHook,
  type CalendarEvent,
  lastDays,
  lastHours,
  today,
  EnsueDatePickerComponent,
  EnsueDateRangePickerComponent,
  EnsueDateTimePickerComponent,
  EnsueEditorExtrasDirective,
  EnsueEventPopupDirective,
  EnsueSchedulerComponent,
  EnsueTimePickerComponent,
  getCalendarDefaults,
  injectCalendarBridge,
  isValidDate,
  provideEnsueCalendar,
  subscribeCalendarDefaults,
  type CalendarTheme,
} from "@ensue/calendar-angular";

interface Occasion {
  id: number;
  name: string;
  from: Date;
  to: Date;
  image?: string;
}

// Reference consumer: standalone + zoneless + OnPush (PRD §10, CO-2/CO-3).
// Exercises the Phase 2 foundations: provideEnsueCalendar with Signal labels (WR-6), the bridge (WR-2)
// and an ng-template rendered through a core render hook (WR-5). Components replace the raw elements later.
const language = signal<"en" | "es">("en");
const labels = computed(() => (language() === "en" ? { today: "Today" } : { today: "Hoy" }));

@Component({
  selector: "app-root",
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    EnsueDatePickerComponent,
    EnsueDateRangePickerComponent,
    EnsueTimePickerComponent,
    EnsueDateTimePickerComponent,
    EnsueSchedulerComponent,
    EnsueEventPopupDirective,
    EnsueEditorExtrasDirective,
    ReactiveFormsModule,
    FormsModule,
  ],
  template: `
    <h1>Standalone + zoneless + OnPush</h1>
    <section id="date-picker">
      <form [formGroup]="form">
        <label
          >Reactive <ensue-date-picker-ng id="reactive" formControlName="start" [min]="min" [showClear]="true"
        /></label>
      </form>
      <p id="reactive-value">{{ iso(form.controls.start.value) }}</p>
      <p id="reactive-status">{{ status() }}</p>
      <button type="button" id="set-reactive" (click)="form.controls.start.setValue(jan15)">Set Jan 15</button>
      <label>ngModel <ensue-date-picker-ng id="ngmodel" name="end" [(ngModel)]="end" [allowTyping]="true" /></label>
      <p id="ngmodel-value">{{ iso(end) }}</p>
      <label>Signal <ensue-date-picker-ng id="signal" [(value)]="signalDate" /></label>
      <p id="signal-value">{{ iso(signalDate()) }}</p>
    </section>
    <section id="time-pickers">
      <form [formGroup]="timeForm">
        <label>Time <ensue-time-picker-ng id="time" formControlName="time" [step]="15" [min]="nineAm" /></label>
      </form>
      <p id="time-value">{{ isoTime(timeForm.controls.time.value) }} {{ timeForm.controls.time.status }}</p>
      <label
        >When
        <ensue-date-time-picker-ng
          id="when"
          name="when"
          [(ngModel)]="when"
          format="MM/dd/yyyy hh:mm a"
          [allowTyping]="true"
      /></label>
      <p id="when-value">{{ isoTime(when) }}</p>
    </section>
    <section id="scheduler" style="height: 640px">
      <ensue-scheduler-ng
        [events]="occasions()"
        [eventMapper]="toEvent"
        [(view)]="schedView"
        [(date)]="schedDate"
        (createRequest)="create($event.event)"
        (updateRequest)="update($event.event)"
        (deleteRequest)="remove($event.event)"
      >
        <ng-template ensueEventPopup let-event let-edit="edit" let-close="close">
          <div class="custom-popup">
            <strong>{{ event.title }}</strong>
            <img class="thumb" alt="" [src]="$any(event.data)?.image" width="48" height="48" />
            <button type="button" class="custom-edit" (click)="edit()">Edit</button>
            <button type="button" (click)="close()">Close</button>
          </div>
        </ng-template>
        <ng-template ensueEditorExtras let-draft let-update="update">
          <button
            type="button"
            class="attach"
            (click)="update({ data: { ...$any(draft.data), image: 'attached.png' } })"
          >
            Attach ({{ $any(draft.data)?.image ?? "none" }})
          </button>
        </ng-template>
      </ensue-scheduler-ng>
      <p id="sched-state">{{ schedView() }} | {{ occasions().length }} | {{ lastAction() }}</p>
    </section>
    <section id="range-picker">
      <form [formGroup]="rangeForm">
        <label
          >Reactive range
          <ensue-date-range-picker-ng
            id="range-reactive"
            formControlName="period"
            valueFormat="tuple"
            [presets]="presets"
            [openOnFocus]="true"
        /></label>
      </form>
      <p id="range-reactive-value">{{ isoRange(rangeForm.controls.period.value) }}</p>
      <label
        >Bound range
        <ensue-date-range-picker-ng
          id="range-bound"
          [presets]="presets"
          [(value)]="range"
          [(presetId)]="presetId"
          (rangeChange)="lastSource.set($event.source)"
      /></label>
      <p id="range-bound-value">{{ isoRange(range()) }} | {{ presetId() ?? "custom" }} | {{ lastSource() }}</p>
    </section>
    <button type="button" (click)="toggle()">Theme: {{ theme() }}</button>
    <button type="button" (click)="switchLanguage()">Language: {{ lang() }}</button>
    <ensue-date-picker [theme]="theme()" />
    <ensue-scheduler [theme]="theme()" />
    <p id="api">{{ apiOk ? "api:ok" : "api:missing" }}</p>
    <p id="label">{{ todayLabel() }}</p>
    <div id="hook-host" #hookHost></div>
    <ng-template #hookTpl let-title="title">
      <span class="hook-content">{{ title }} {{ clicks() }}</span>
      <button type="button" class="hook-button" (click)="clicks.set(clicks() + 1)">hook click</button>
    </ng-template>
  `,
})
class AppComponent {
  readonly toEvent = (o: Occasion): CalendarEvent => ({
    id: o.id,
    title: o.name,
    start: o.from,
    end: o.to,
    data: { image: o.image },
  });
  readonly occasions = signal<Occasion[]>([
    { id: 1, name: "Field visit", from: new Date(2026, 2, 11, 9), to: new Date(2026, 2, 11, 11), image: "field.png" },
  ]);
  readonly schedView = signal<"day" | "week" | "workWeek" | "month" | "agenda" | null>("month");
  readonly schedDate = signal<Date | null>(new Date(2026, 2, 11));
  readonly lastAction = signal("none");
  create(e: Omit<CalendarEvent, "id">) {
    this.occasions.update((list) => [...list, { id: list.length + 1, name: e.title, from: e.start, to: e.end }]);
    this.lastAction.set("created");
  }
  update(e: CalendarEvent) {
    const image = (e.data as { image?: string } | undefined)?.image;
    this.occasions.update((list) =>
      list.map((o) => (o.id === e.id ? { ...o, name: e.title, from: e.start, to: e.end, image } : o)),
    );
    this.lastAction.set(`updated ${image ?? ""}`.trim());
  }
  remove(e: CalendarEvent) {
    this.occasions.update((list) => list.filter((o) => o.id !== e.id));
    this.lastAction.set("deleted");
  }
  readonly presets = [lastHours(24), today(), lastDays(7)];
  readonly nineAm = new Date(2000, 0, 1, 9, 0);
  readonly timeForm = new FormGroup({ time: new FormControl<Date | null>(null, Validators.required) });
  when: Date | null = new Date(2026, 2, 5, 14, 30);
  readonly isoTime = (d: Date | null | undefined) =>
    d
      ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`
      : "none";
  readonly rangeForm = new FormGroup({ period: new FormControl<[Date, Date] | null>(null) });
  readonly isoRange = (r: unknown) => {
    if (!r) return "none";
    const [a, b] = Array.isArray(r) ? r : [(r as { start: Date }).start, (r as { end: Date }).end];
    const f = (d: Date) =>
      `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
    return `${f(a)} → ${f(b)}`;
  };
  readonly range = signal<{ start: Date; end: Date } | [Date, Date] | null>({
    start: new Date(2026, 2, 1),
    end: new Date(2026, 2, 31, 23, 59),
  });
  readonly presetId = signal<string | null>(null);
  readonly lastSource = signal("none");
  readonly jan15 = new Date(2026, 0, 15);
  readonly min = new Date(2026, 0, 10);
  readonly form = new FormGroup({ start: new FormControl<Date | null>(null, Validators.required) });
  readonly status = signal("");
  end: Date | null = null;
  readonly signalDate = signal<Date | null>(new Date(2026, 1, 2));
  readonly iso = (d: Date | null | undefined) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : "none");
  readonly theme = signal<CalendarTheme>("light");
  readonly lang = language;
  readonly clicks = signal(0);
  readonly todayLabel = signal(String(getCalendarDefaults().labels.today));
  readonly apiOk = isValidDate(new Date());
  private readonly hookTpl = viewChild.required<TemplateRef<{ title: string }>>("hookTpl");
  private readonly hookHost = viewChild.required<ElementRef<HTMLElement>>("hookHost");

  constructor() {
    const bridge = injectCalendarBridge();
    const updateStatus = () =>
      this.status.set(
        `${this.form.controls.start.status} ${this.form.controls.start.touched ? "touched" : "untouched"}`,
      );
    updateStatus();
    const sub = this.form.events.subscribe(updateStatus);
    bridge.onDestroy(() => sub.unsubscribe());
    const injector = inject(Injector);
    const off = subscribeCalendarDefaults(() =>
      bridge.inside(() => this.todayLabel.set(String(getCalendarDefaults().labels.today))),
    );
    bridge.onDestroy(off);
    afterNextRender(() => {
      const cleanup = createTemplateHook(this.hookTpl(), injector)({ title: "Hook" }, this.hookHost().nativeElement);
      bridge.onDestroy(() => cleanup?.());
    });
  }

  toggle() {
    this.theme.update((t) => (t === "light" ? "dark" : "light"));
  }

  switchLanguage() {
    language.update((l) => (l === "en" ? "es" : "en"));
  }
}

bootstrapApplication(AppComponent, {
  providers: [provideZonelessChangeDetection(), provideEnsueCalendar({ firstDayOfWeek: 0, labels })],
}).catch((err) => console.error(err));
