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
  TimePicker,
  validateTime,
  type CalendarConfigInput,
  type CalendarTheme,
  type CloseDetail,
  type TimeValidity,
  toDateValue,
} from "@ensue/calendar-web/api";
import { injectCalendarBridge } from "./bridge";

/**
 * `<ensue-time-picker-ng>` — Angular date picker (PRD WR-2 – WR-4, DP-1 – DP-7).
 *
 * ```html
 * <ensue-time-picker-ng formControlName="start" [step]="15" [min]="nineAm" />
 * <ensue-time-picker-ng [(value)]="time" (timeChange)="save($event)" format="HH:mm" />
 * ```
 *
 * `min`/`max` compare the time of day; picking a time keeps the date part of the value (or today).
 * Errors: `required`, `ensueTimeParse`, `ensueTimeMin` `{ min, actual }`, `ensueTimeMax` `{ max, actual }`.
 * The control is marked touched when the popup closes or focus leaves the field.
 */
@Component({
  selector: "ensue-time-picker-ng",
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "ensue-time-picker-ng", "(focusout)": "onFocusOut($event)" },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EnsueTimePickerComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => EnsueTimePickerComponent), multi: true },
  ],
})
export class EnsueTimePickerComponent implements ControlValueAccessor, Validator {
  /** Selected date (two-way: `[(value)]`). */
  readonly value = model<Date | null>(null);
  readonly min = input<Date | null>(null);
  readonly max = input<Date | null>(null);
  /** Minutes between time-list entries. */
  readonly step = input(30);
  readonly placeholder = input<string>();
  /** Pattern such as `h:mm a` or `HH:mm`; defaults to `provideEnsueCalendar({ timeFormat })`. */
  readonly format = input<string>();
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
  /** The user picked, typed or cleared a time (not emitted for programmatic changes). */
  readonly timeChange = output<Date | null>();
  readonly validityChange = output<TimeValidity>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly bridge = injectCalendarBridge();
  private readonly formDisabled = signal(false);
  private parseError = false;
  private picker: TimePicker | null = null;
  private onChange: (value: Date | null) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return; // custom elements render on the client only
    const { bridge } = this;
    this.picker = bridge.outside(
      () =>
        new TimePicker({
          target: this.host,
          onChange: ({ value }) =>
            bridge.inside(() => {
              this.value.set(value);
              this.onChange(value);
              this.timeChange.emit(value);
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
        step: this.step(),
        placeholder: this.placeholder(),
        format: this.format(),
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
    const v = validateTime(value, {
      min: this.min(),
      max: this.max(),
      required: this.required(),
      parseError: this.parseError,
    });
    if (v.valid) return null;
    const errors: ValidationErrors = {};
    if (v.required) errors["required"] = true;
    if (v.parse) errors["ensueTimeParse"] = true;
    if (v.min) errors["ensueTimeMin"] = { min: this.min(), actual: value };
    if (v.max) errors["ensueTimeMax"] = { max: this.max(), actual: value };
    return errors;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }
}
