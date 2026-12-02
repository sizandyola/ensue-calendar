/** Playground pages (TASKS 1.8). Component pages show the elements; foundation pages show internals (Phase 2). */
import type { Component } from "svelte";
import TokensPage from "./foundations/TokensPage.svelte";
import I18nPage from "./foundations/I18nPage.svelte";
import PopupPage from "./foundations/PopupPage.svelte";
import GridPage from "./foundations/GridPage.svelte";
import DatePickerPage from "./components/DatePickerPage.svelte";
import DateRangePickerPage from "./components/DateRangePickerPage.svelte";
import TimePickerPage from "./components/TimePickerPage.svelte";
import DateTimePickerPage from "./components/DateTimePickerPage.svelte";
import SchedulerPage from "./components/SchedulerPage.svelte";
import ScoutPage from "./components/ScoutPage.svelte";

export interface DemoPage {
  id: string;
  title: string;
  group: "Components" | "Foundations";
  /** Static HTML (custom elements) … */
  html?: string;
  /** … or a Svelte component receiving `{ theme }`. */
  component?: Component<{ theme: "light" | "dark" | "auto" }>;
}

export const pages: DemoPage[] = [
  { id: "date-picker", title: "Date picker", group: "Components", component: DatePickerPage },
  {
    id: "date-range-picker",
    title: "Date-range picker",
    group: "Components",
    component: DateRangePickerPage,
  },
  { id: "time-picker", title: "Time picker", group: "Components", component: TimePickerPage },
  {
    id: "date-time-picker",
    title: "Date-time picker",
    group: "Components",
    component: DateTimePickerPage,
  },
  { id: "scheduler", title: "Scheduler", group: "Components", component: SchedulerPage },
  { id: "scheduler-scout", title: "Scheduler: scout-web parity", group: "Components", component: ScoutPage },
  { id: "tokens", title: "Design tokens", group: "Foundations", component: TokensPage },
  { id: "i18n", title: "Labels & locale", group: "Foundations", component: I18nPage },
  { id: "popup", title: "Popup layer", group: "Foundations", component: PopupPage },
  { id: "calendar-grid", title: "Calendar grid", group: "Foundations", component: GridPage },
];
