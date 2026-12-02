import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  type ElementRef,
  inject,
  Injector,
  NgModule,
  type OnDestroy,
  provideZoneChangeDetection,
  type TemplateRef,
  ViewChild,
} from "@angular/core";
import { BrowserModule, platformBrowser } from "@angular/platform-browser";
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import {
  createTemplateHook,
  type CalendarEvent,
  lastDays,
  lastHours,
  today,
  EnsueCalendarModule,
  getCalendarDefaults,
  isValidDate,
  provideEnsueCalendar,
  type CalendarTheme,
} from "@ensue/calendar-angular";

interface Occasion {
  id: number;
  name: string;
  from: Date;
  to: Date;
  image?: string;
}

// Reference consumer: NgModule + zone.js + Eager change detection — the scout-web setup (PRD CO-2/CO-3, WR-7).
// Exercises provideEnsueCalendar with plain labels (WR-6) and an ng-template rendered through a hook (WR-5).
// This app deliberately mirrors scout-web: NgModule declarations and Eager change detection.
/* eslint-disable @angular-eslint/prefer-standalone, @angular-eslint/prefer-on-push-component-change-detection */
@Component({
  selector: "app-root",
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1>NgModule + zone.js + Eager</h1>
    <section id="date-picker">
      <form [formGroup]="form">
        <label
          >Reactive <ensue-date-picker-ng id="reactive" formControlName="start" [min]="min" [showClear]="true"
        /></label>
      </form>
      <p id="reactive-value">{{ iso(form.controls.start.value) }}</p>
      <p id="reactive-status">
        {{ form.controls.start.status }} {{ form.controls.start.touched ? "touched" : "untouched" }}
      </p>
      <button type="button" id="set-reactive" (click)="form.controls.start.setValue(jan15)">Set Jan 15</button>
      <label>ngModel <ensue-date-picker-ng id="ngmodel" name="end" [(ngModel)]="end" [allowTyping]="true" /></label>
      <p id="ngmodel-value">{{ iso(end) }}</p>
      <label>Two-way <ensue-date-picker-ng id="signal" [(value)]="twoWay" /></label>
      <p id="signal-value">{{ iso(twoWay) }}</p>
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
        [events]="occasions"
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
      <p id="sched-state">{{ schedView }} | {{ occasions.length }} | {{ lastAction }}</p>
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
          (rangeChange)="lastSource = $event.source"
      /></label>
      <p id="range-bound-value">{{ isoRange(range) }} | {{ presetId ?? "custom" }} | {{ lastSource }}</p>
    </section>
    <button type="button" (click)="toggle()">Theme: {{ theme }}</button>
    <ensue-date-picker [theme]="theme" />
    <ensue-scheduler [theme]="theme" />
    <p id="api">{{ apiOk ? "api:ok" : "api:missing" }}</p>
    <p id="label">{{ todayLabel }}</p>
    <div id="hook-host" #hookHost></div>
    <ng-template #hookTpl let-title="title">
      <span class="hook-content">{{ title }} {{ clicks }}</span>
      <button type="button" class="hook-button" (click)="clicks = clicks + 1">hook click</button>
    </ng-template>
  `,
})
class AppComponent implements AfterViewInit, OnDestroy {
  readonly toEvent = (o: Occasion): CalendarEvent => ({
    id: o.id,
    title: o.name,
    start: o.from,
    end: o.to,
    data: { image: o.image },
  });
  occasions: Occasion[] = [
    { id: 1, name: "Field visit", from: new Date(2026, 2, 11, 9), to: new Date(2026, 2, 11, 11), image: "field.png" },
  ];
  schedView: "day" | "week" | "workWeek" | "month" | "agenda" | null = "month";
  schedDate: Date | null = new Date(2026, 2, 11);
  lastAction = "none";
  create(e: Omit<CalendarEvent, "id">) {
    this.occasions = [...this.occasions, { id: this.occasions.length + 1, name: e.title, from: e.start, to: e.end }];
    this.lastAction = "created";
  }
  update(e: CalendarEvent) {
    const image = (e.data as { image?: string } | undefined)?.image;
    this.occasions = this.occasions.map((o) =>
      o.id === e.id ? { ...o, name: e.title, from: e.start, to: e.end, image } : o,
    );
    this.lastAction = `updated ${image ?? ""}`.trim();
  }
  remove(e: CalendarEvent) {
    this.occasions = this.occasions.filter((o) => o.id !== e.id);
    this.lastAction = "deleted";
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
  range: { start: Date; end: Date } | [Date, Date] | null = {
    start: new Date(2026, 2, 1),
    end: new Date(2026, 2, 31, 23, 59),
  };
  presetId: string | null = null;
  lastSource = "none";
  readonly jan15 = new Date(2026, 0, 15);
  readonly min = new Date(2026, 0, 10);
  readonly form = new FormGroup({ start: new FormControl<Date | null>(null, Validators.required) });
  end: Date | null = null;
  twoWay: Date | null = new Date(2026, 1, 2);
  readonly iso = (d: Date | null | undefined) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : "none");
  theme: CalendarTheme = "light";
  clicks = 0;
  readonly todayLabel = String(getCalendarDefaults().labels.today);
  readonly apiOk = isValidDate(new Date());
  @ViewChild("hookTpl", { static: true }) hookTpl!: TemplateRef<{ title: string }>;
  @ViewChild("hookHost", { static: true }) hookHost!: ElementRef<HTMLElement>;
  private readonly injector = inject(Injector);
  private cleanup: void | (() => void) = undefined;

  ngAfterViewInit() {
    this.cleanup = createTemplateHook(this.hookTpl, this.injector)({ title: "Hook" }, this.hookHost.nativeElement);
  }

  ngOnDestroy() {
    this.cleanup?.();
  }

  toggle() {
    this.theme = this.theme === "light" ? "dark" : "light";
  }
}
/* eslint-enable @angular-eslint/prefer-standalone, @angular-eslint/prefer-on-push-component-change-detection */

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, EnsueCalendarModule, FormsModule, ReactiveFormsModule],
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideEnsueCalendar({ locale: "es-ES", labels: { today: "Hoy" } }),
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  bootstrap: [AppComponent],
})
class AppModule {}

platformBrowser()
  .bootstrapModule(AppModule)
  .catch((err) => console.error(err));
