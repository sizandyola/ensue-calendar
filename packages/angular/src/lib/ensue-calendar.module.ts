import { NgModule } from "@angular/core";
import { EnsueDatePickerComponent } from "./date-picker.component";
import { EnsueDateRangePickerComponent } from "./date-range-picker.component";
import { EnsueTimePickerComponent } from "./time-picker.component";
import { EnsueDateTimePickerComponent } from "./date-time-picker.component";
import { EnsueSchedulerComponent } from "./scheduler.component";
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

const ALL = [
  EnsueDatePickerComponent,
  EnsueDateRangePickerComponent,
  EnsueTimePickerComponent,
  EnsueDateTimePickerComponent,
  EnsueSchedulerComponent,
  EnsueToolbarDirective,
  EnsueCellPopupDirective,
  EnsueEventPopupDirective,
  EnsueEditorDirective,
  EnsueEditorExtrasDirective,
  EnsueEventTemplateDirective,
  EnsueCellTemplateDirective,
  EnsueDateHeaderDirective,
  EnsueTooltipDirective,
];

/**
 * NgModule for NgModule-based apps (PRD WR-7): import it to use every Ensue Calendar component and the
 * scheduler's template directives. Everything is standalone, so standalone apps import pieces directly.
 */
@NgModule({ imports: ALL, exports: ALL })
export class EnsueCalendarModule {}
