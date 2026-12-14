import { Directive, inject, TemplateRef } from "@angular/core";
import type {
  CalendarEvent,
  CellHookContext,
  CellPopupContext,
  DateHeaderContext,
  EditorContext,
  EditorExtrasContext,
  EventHookContext,
  EventPopupContext,
  ToolbarContext,
} from "@ensue/calendar-web/api";

/** Template context: the hook context plus `$implicit` for `let-x` (PRD WR-5). */
export type EnsueTemplateContext<C, I> = C & { $implicit: I };

/** `<ng-template ensueToolbar let-ctx>` — replaces the toolbar (`ctx`: title, view, previous(), next(), today(), setView()). */
@Directive({ selector: "ng-template[ensueToolbar]" })
export class EnsueToolbarDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<ToolbarContext, ToolbarContext>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueToolbarDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<ToolbarContext, ToolbarContext> {
    return true;
  }
}

/** `<ng-template ensueCellPopup let-ctx>` — new-event quick popup (`ctx`: start, end, allDay, save(title), openEditor(), close()). */
@Directive({ selector: "ng-template[ensueCellPopup]" })
export class EnsueCellPopupDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<CellPopupContext, CellPopupContext>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueCellPopupDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<CellPopupContext, CellPopupContext> {
    return true;
  }
}

/** `<ng-template ensueEventPopup let-event let-edit="edit" let-close="close">` — event quick popup. */
@Directive({ selector: "ng-template[ensueEventPopup]" })
export class EnsueEventPopupDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<EventPopupContext, CalendarEvent>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueEventPopupDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<EventPopupContext, CalendarEvent> {
    return true;
  }
}

/** `<ng-template ensueEditor let-event let-save="save" let-cancel="cancel">` — replaces the whole editor. */
@Directive({ selector: "ng-template[ensueEditor]" })
export class EnsueEditorDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<EditorContext, CalendarEvent>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueEditorDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<EditorContext, CalendarEvent> {
    return true;
  }
}

/** `<ng-template ensueEditorExtras let-draft let-update="update">` — extra fields inside the built-in editor. */
@Directive({ selector: "ng-template[ensueEditorExtras]" })
export class EnsueEditorExtrasDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<EditorExtrasContext, CalendarEvent>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueEditorExtrasDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<EditorExtrasContext, CalendarEvent> {
    return true;
  }
}

/** `<ng-template ensueEventTemplate let-event let-timeText="timeText">` — content of every event chip. */
@Directive({ selector: "ng-template[ensueEventTemplate]" })
export class EnsueEventTemplateDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<EventHookContext, CalendarEvent>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueEventTemplateDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<EventHookContext, CalendarEvent> {
    return true;
  }
}

/** `<ng-template ensueCellTemplate let-cell>` — content of month cells and time slots. */
@Directive({ selector: "ng-template[ensueCellTemplate]" })
export class EnsueCellTemplateDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<CellHookContext, CellHookContext>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueCellTemplateDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<CellHookContext, CellHookContext> {
    return true;
  }
}

/** `<ng-template ensueDateHeader let-date>` — day headers. */
@Directive({ selector: "ng-template[ensueDateHeader]" })
export class EnsueDateHeaderDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<DateHeaderContext, Date>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueDateHeaderDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<DateHeaderContext, Date> {
    return true;
  }
}

/** `<ng-template ensueTooltip let-event>` — event tooltip content (needs `[showTooltip]="true"`). */
@Directive({ selector: "ng-template[ensueTooltip]" })
export class EnsueTooltipDirective {
  readonly template = inject<TemplateRef<EnsueTemplateContext<EventPopupContext, CalendarEvent>>>(TemplateRef);
  static ngTemplateContextGuard(
    _d: EnsueTooltipDirective,
    _ctx: unknown,
  ): _ctx is EnsueTemplateContext<EventPopupContext, CalendarEvent> {
    return true;
  }
}

export const ENSUE_SCHEDULER_DIRECTIVES = [
  EnsueToolbarDirective,
  EnsueCellPopupDirective,
  EnsueEventPopupDirective,
  EnsueEditorDirective,
  EnsueEditorExtrasDirective,
  EnsueEventTemplateDirective,
  EnsueCellTemplateDirective,
  EnsueDateHeaderDirective,
  EnsueTooltipDirective,
] as const;
