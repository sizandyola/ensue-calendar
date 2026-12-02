import { ChangeDetectorRef, DestroyRef, DOCUMENT, inject, NgZone, type OutputEmitterRef } from "@angular/core";
import { injectEnsueCalendarStyles } from "./style-injector";

/**
 * Glue every Ensue Calendar component uses (PRD WR-2, CO-2, CO-3). Call in an injection context.
 * - `outside(fn)`: create/update the core element outside the Angular zone so its internal listeners
 *   and timers never trigger app-wide change detection in zone.js apps.
 * - `emit(output, value)`: re-enter the zone and mark the component for check, so outputs and
 *   `ControlValueAccessor` callbacks update the host under Eager, OnPush and zoneless alike.
 */
export interface CalendarBridge {
  outside<T>(fn: () => T): T;
  emit<T>(output: OutputEmitterRef<T>, value: T): void;
  inside<T>(fn: () => T): T;
  onDestroy(fn: () => void): void;
}

export function injectCalendarBridge(): CalendarBridge {
  const zone = inject(NgZone);
  const cdr = inject(ChangeDetectorRef);
  const destroyRef = inject(DestroyRef);
  injectEnsueCalendarStyles(inject(DOCUMENT));
  const inside = <T>(fn: () => T): T =>
    zone.run(() => {
      const result = fn();
      cdr.markForCheck();
      return result;
    });
  return {
    outside: (fn) => zone.runOutsideAngular(fn),
    inside,
    emit: (output, value) => inside(() => output.emit(value)),
    onDestroy: (fn) => destroyRef.onDestroy(fn),
  };
}
