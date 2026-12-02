/* eslint-disable @typescript-eslint/no-explicit-any -- event detail types vary per element */
// Lets Svelte demo pages use the custom elements with typed events.
import type { HTMLAttributes } from "svelte/elements";

type SchedulerEvents = {
  [
    K in `on${"createrequest" | "updaterequest" | "deleterequest" | "rangechange" | "cellclick" | "eventclick" | "viewchange" | "datechange"}`
  ]?: (event: CustomEvent<any>) => void;
};

type PickerEvents = {
  onchange?: (event: CustomEvent<any>) => void;
  oninput?: (event: CustomEvent<any>) => void;
  onvaliditychange?: (event: CustomEvent) => void;
  onopen?: (event: CustomEvent) => void;
  onclose?: (event: CustomEvent) => void;
};

declare module "svelte/elements" {
  export interface SvelteHTMLElements {
    "ensue-date-picker": Omit<HTMLAttributes<HTMLElement>, keyof PickerEvents> & PickerEvents & Record<string, unknown>;
    "ensue-date-range-picker": Omit<HTMLAttributes<HTMLElement>, keyof PickerEvents> &
      PickerEvents &
      Record<string, unknown>;
  }
}
