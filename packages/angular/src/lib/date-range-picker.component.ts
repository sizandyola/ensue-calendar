import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  model,
  output,
  PLATFORM_ID,
  signal,
  untracked,
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import {
  type AbstractControl,
  type ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  type ValidationErrors,
  type Validator,
} from "@angular/forms";
import {
  DateRangePicker,
  fromRangeValue,
  toRangeValue,
  validateRange,
  type CalendarConfigInput,
  type CalendarTheme,
  type CloseDetail,
  type DateRange,
  type DateRangeTuple,
  type RangeChangeDetail,
  type RangePreset,
  type RangeValidity,
  type RangeValueFormat,
} from "@ensue/calendar-web/api";
import { injectCalendarBridge } from "./bridge";

/** Value of the component: `{ start, end }`, or `[start, end]` with `valueFormat="tuple"`. */
export type EnsueRangeValue = DateRange | DateRangeTuple | null;

/** Payload of `(rangeChange)` (RP-4). */
export interface EnsueRangeChange {
  value: EnsueRangeValue;
  presetId: string | null;
  source: RangeChangeDetail["source"];
}

/**
 * `<ensue-date-range-picker-ng>` — Angular date-range picker with presets (PRD WR-2 – WR-4, RP-1 – RP-10).
 *
 * ```html
 * <ensue-date-range-picker-ng [presets]="presets" [(value)]="range" [(presetId)]="presetId"
 *                             (rangeChange)="load($event)" [openOnFocus]="true" />
 * <ensue-date-range-picker-ng formControlName="period" valueFormat="tuple" />
 * ```
 *
 * Forms: ControlValueAccessor + Validator (`required`, `ensueRangeMin`, `ensueRangeMax`). `presetId` is a
 * separate two-way binding so apps can persist which preset was used (e.g. in the URL).
 */
@Component({
  selector: "ensue-date-range-picker-ng",
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "ensue-date-range-picker-ng", "(focusout)": "onFocusOut($event)" },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EnsueDateRangePickerComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => EnsueDateRangePickerComponent), multi: true },
  ],
})
export class EnsueDateRangePickerComponent implements ControlValueAccessor, Validator {
  readonly value = model<EnsueRangeValue>(null);
  readonly presetId = model<string | null>(null);
  readonly valueFormat = input<RangeValueFormat>("object");
  readonly presets = input<RangePreset[]>([]);
  readonly min = input<Date | null>(null);
  readonly max = input<Date | null>(null);
  readonly dateFilter = input<((date: Date) => boolean) | null>(null);
  readonly placeholder = input<string>();
  readonly format = input<string>();
  readonly panelClass = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string>();
  readonly openOnFocus = input(false, { transform: booleanAttribute });
  readonly showClear = input(false, { transform: booleanAttribute });
  /** RP-8: start/end time selects for custom ranges. */
  readonly withTime = input(false, { transform: booleanAttribute });
  readonly timeStep = input(30);
  readonly timeFormat = input<string>();
  readonly label = input<string>();
  readonly inputId = input<string>();
  readonly theme = input<CalendarTheme>("auto");
  readonly locale = input<string>();
  readonly firstDayOfWeek = input<number | "locale">();
  readonly labels = input<CalendarConfigInput["labels"]>();

  /** The user chose a preset, applied a custom range or cleared (not emitted for programmatic changes). */
  readonly rangeChange = output<EnsueRangeChange>();
  readonly opened = output<void>();
  readonly closed = output<CloseDetail>();
  readonly validityChange = output<RangeValidity>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly bridge = injectCalendarBridge();
  private readonly formDisabled = signal(false);
  private picker: DateRangePicker | null = null;
  private onChange: (value: EnsueRangeValue) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const { bridge } = this;
    this.picker = bridge.outside(
      () =>
        new DateRangePicker({
          target: this.host,
          onChange: ({ value, presetId, source }) =>
            bridge.inside(() => {
              const formatted = toRangeValue(value as DateRange | null, untracked(this.valueFormat));
              this.value.set(formatted);
              this.presetId.set(presetId);
              this.onChange(formatted);
              this.rangeChange.emit({ value: formatted, presetId, source });
            }),
          onOpen: () => bridge.emit(this.opened, undefined),
          onClose: (detail) =>
            bridge.inside(() => {
              this.onTouched();
              this.closed.emit(detail);
            }),
          onValidityChange: (validity) => bridge.emit(this.validityChange, validity),
        }),
    );
    bridge.onDestroy(() => this.picker?.destroy());

    effect(() => {
      const options = {
        value: fromRangeValue(this.value()),
        presetId: this.presetId(),
        presets: this.presets(),
        min: this.min(),
        max: this.max(),
        dateFilter: this.dateFilter(),
        placeholder: this.placeholder(),
        format: this.format(),
        panelClass: this.panelClass(),
        disabled: this.disabled() || this.formDisabled(),
        required: this.required(),
        name: this.name(),
        openOnFocus: this.openOnFocus(),
        showClear: this.showClear(),
        withTime: this.withTime(),
        timeStep: this.timeStep(),
        timeFormat: this.timeFormat(),
        label: this.label(),
        inputId: this.inputId(),
        theme: this.theme(),
        locale: this.locale(),
        firstDayOfWeek: this.firstDayOfWeek(),
        labels: this.labels(),
      };
      bridge.outside(() => this.picker?.update(options));
    });

    effect(() => {
      this.min();
      this.max();
      this.required();
      untracked(() => this.onValidatorChange());
    });
  }

  open(): void {
    this.bridge.outside(() => this.picker?.open());
  }

  close(): void {
    this.bridge.outside(() => this.picker?.close());
  }

  focus(): void {
    this.picker?.focus();
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.host.contains(event.relatedTarget as Node | null)) this.onTouched();
  }

  // ── ControlValueAccessor ────────────────────────────────────────────────────
  writeValue(value: EnsueRangeValue | undefined): void {
    const range = fromRangeValue(value ?? null);
    this.value.set(range ? toRangeValue(range, this.valueFormat()) : null);
    this.presetId.set(null);
  }

  registerOnChange(fn: (value: EnsueRangeValue) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }

  // ── Validator ──────────────────────────────────────────────────────────────
  validate(control: AbstractControl<EnsueRangeValue>): ValidationErrors | null {
    const value = fromRangeValue(control.value);
    const v = validateRange(value, { min: this.min(), max: this.max(), required: this.required() });
    if (v.valid) return null;
    const errors: ValidationErrors = {};
    if (v.required) errors["required"] = true;
    if (v.min) errors["ensueRangeMin"] = { min: this.min(), actual: value?.start };
    if (v.max) errors["ensueRangeMax"] = { max: this.max(), actual: value?.end };
    return errors;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }
}
