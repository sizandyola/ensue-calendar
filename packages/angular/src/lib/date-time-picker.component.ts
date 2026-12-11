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
  DateTimePicker,
  validateDateTime,
  type CalendarConfigInput,
  type CalendarTheme,
  type CloseDetail,
  type DateValidity,
  toDateValue,
} from "@ensue/calendar-web/api";
import { injectCalendarBridge } from "./bridge";

/**
 * `<ensue-date-time-picker-ng>` — Angular date-time picker (PRD WR-2 – WR-4, TP-3, TP-4).
 *
 * ```html
 * <ensue-date-time-picker-ng formControlName="when" format="MM/dd/yyyy hh:mm a" [step]="30" />
 * <ensue-date-time-picker-ng [(value)]="start" (dateChange)="save($event)" />
 * ```
 *
 * `min`/`max` are exact instants. Works with reactive and template-driven forms. Errors:
 * `required`, `ensueDateParse`, `ensueDateMin` `{ min, actual }`, `ensueDateMax` `{ max, actual }`, `ensueDateFilter`.
 * The control is marked touched when the popup closes or focus leaves the field.
 */
@Component({
  selector: "ensue-date-time-picker-ng",
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "ensue-date-time-picker-ng", "(focusout)": "onFocusOut($event)" },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EnsueDateTimePickerComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => EnsueDateTimePickerComponent), multi: true },
  ],
})
export class EnsueDateTimePickerComponent implements ControlValueAccessor, Validator {
  /** Selected date (two-way: `[(value)]`). */
  readonly value = model<Date | null>(null);
  readonly min = input<Date | null>(null);
  readonly max = input<Date | null>(null);
  readonly dateFilter = input<((date: Date) => boolean) | null>(null);
  /** Minutes between time-list entries. */
  readonly step = input(30);
  readonly placeholder = input<string>();
  /** Field pattern such as `MM/dd/yyyy hh:mm a`; defaults to `provideEnsueCalendar({ dateTimeFormat })`. */
  readonly format = input<string>();
  /** Time-list pattern; defaults to `timeFormat`. */
  readonly timeFormat = input<string>();
  readonly panelClass = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string>();
  readonly allowTyping = input(false, { transform: booleanAttribute });
  readonly showClear = input(false, { transform: booleanAttribute });
  /** Accessible name of the input when no `<label>` is associated. */
  readonly label = input<string>();
  readonly inputId = input<string>();
  readonly theme = input<CalendarTheme>("auto");
  readonly locale = input<string>();
  readonly firstDayOfWeek = input<number | "locale">();
  readonly labels = input<CalendarConfigInput["labels"]>();

  readonly opened = output<void>();
  readonly closed = output<CloseDetail>();
  /** The user picked, typed or cleared a date (not emitted for programmatic changes). */
  readonly dateChange = output<Date | null>();
  readonly validityChange = output<DateValidity>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly bridge = injectCalendarBridge();
  private readonly formDisabled = signal(false);
  private parseError = false;
  private picker: DateTimePicker | null = null;
  private onChange: (value: Date | null) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return; // custom elements render on the client only
    const { bridge } = this;
    this.picker = bridge.outside(
      () =>
        new DateTimePicker({
          target: this.host,
          onChange: ({ value }) =>
            bridge.inside(() => {
              this.value.set(value);
              this.onChange(value);
              this.dateChange.emit(value);
            }),
          onOpen: () => bridge.emit(this.opened, undefined),
          onClose: (detail) =>
            bridge.inside(() => {
              this.onTouched();
              this.closed.emit(detail);
            }),
          onValidityChange: (validity) =>
            bridge.inside(() => {
              if (this.parseError !== !!validity.parse) {
                this.parseError = !!validity.parse;
                this.onValidatorChange();
              }
              this.validityChange.emit(validity);
            }),
        }),
    );
    bridge.onDestroy(() => this.picker?.destroy());

    effect(() => {
      const options = {
        value: this.value(),
        min: this.min(),
        max: this.max(),
        dateFilter: this.dateFilter(),
        step: this.step(),
        placeholder: this.placeholder(),
        format: this.format(),
        timeFormat: this.timeFormat(),
        panelClass: this.panelClass(),
        disabled: this.disabled() || this.formDisabled(),
        required: this.required(),
        name: this.name(),
        allowTyping: this.allowTyping(),
        showClear: this.showClear(),
        label: this.label(),
        inputId: this.inputId(),
        theme: this.theme(),
        locale: this.locale(),
        firstDayOfWeek: this.firstDayOfWeek(),
        labels: this.labels(),
      };
      bridge.outside(() => this.picker?.update(options));
    });

    // Constraint inputs change the validation result without a value change.
    effect(() => {
      this.min();
      this.max();
      this.dateFilter();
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
  // Accepts Date, ISO string or epoch ms (e.g. a model straight from an API). Display only: the form value is not
  // rewritten until the user picks a date.
  writeValue(value: Date | string | number | null | undefined): void {
    this.value.set(toDateValue(value));
  }

  registerOnChange(fn: (value: Date | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }

  // ── Validator ──────────────────────────────────────────────────────────────
  validate(control: AbstractControl<Date | null>): ValidationErrors | null {
    const value = control.value instanceof Date ? control.value : null;
    const v = validateDateTime(value, {
      min: this.min(),
      max: this.max(),
      dateFilter: this.dateFilter(),
      required: this.required(),
      parseError: this.parseError,
    });
    if (v.valid) return null;
    const errors: ValidationErrors = {};
    if (v.required) errors["required"] = true;
    if (v.parse) errors["ensueDateParse"] = true;
    if (v.min) errors["ensueDateMin"] = { min: this.min(), actual: value };
    if (v.max) errors["ensueDateMax"] = { max: this.max(), actual: value };
    if (v.filter) errors["ensueDateFilter"] = true;
    return errors;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }
}
