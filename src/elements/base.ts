/**
 * Custom-element base (PRD §8.3, PK-9). Each element is declared with a property table; the base
 * generates `observedAttributes`, typed getters/setters and attribute parsing, mounts the Svelte
 * component into light DOM and updates its props in place (no remount on change).
 */
import { flushSync, mount, unmount, type Component } from "svelte";
import type { CalendarTheme } from "../types";
import { parseISODate } from "../lib/format/iso";
import { createReactiveProps } from "./reactive-props.svelte";
import { defineElement } from "./define";

export type PropType = "string" | "boolean" | "number" | "date" | "json" | "enum" | "function";

export interface PropSpec<T = unknown> {
  type: PropType;
  default: T;
  /** Attribute name; defaults to the kebab-case property name. `false` = property only (functions, objects). */
  attribute?: string | false;
  /** Allowed values for `enum`; anything else falls back to `default`. */
  values?: readonly T[];
  /** Custom coercion for both attribute strings and property values. */
  coerce?: (value: unknown) => T;
  /**
   * Mirror the property to its attribute: booleans toggle it, other values set or remove it. Needed where the
   * platform reads the attribute, e.g. `disabled` and `name` of form-associated elements.
   */
  reflect?: boolean;
}

export type PropTable = Record<string, PropSpec>;

/** Props every Svelte component mounted by the base receives in addition to its table. */
export interface ElementContext {
  /** The custom element. */
  host: HTMLElement;
  /** Dispatch a `CustomEvent` (`bubbles`, `composed`); returns `false` if a listener called `preventDefault()`. */
  emit: (name: string, detail?: unknown) => boolean;
  /**
   * Write a property from inside the component (user picked a value) or update a read-only one
   * (e.g. `validity`). Table properties are coerced like external assignments.
   */
  set: (name: string, value: unknown) => void;
  /** `ElementInternals` of form-associated elements (`null` when unsupported or not form-associated). */
  internals: ElementInternals | null;
  /** True while a surrounding `<fieldset disabled>` disables the element (form-associated only). */
  formDisabled: boolean;
}

/** Properties shared by every element (SH-1 – SH-3, SH-6). */
export const COMMON_PROPS = {
  theme: { type: "enum", default: "auto", values: ["light", "dark", "auto"] } satisfies PropSpec<CalendarTheme>,
  locale: { type: "string", default: undefined } as PropSpec<string | undefined>,
  firstDayOfWeek: {
    type: "string",
    default: undefined,
    coerce: (v: unknown) => {
      if (v === "locale") return "locale";
      if (v === null || v === undefined || v === "") return undefined;
      const n = Number(v);
      return Number.isInteger(n) && n >= 0 && n <= 6 ? n : undefined;
    },
  } as PropSpec<number | "locale" | undefined>,
  labels: { type: "json", default: undefined } as PropSpec<Record<string, unknown> | undefined>,
} satisfies PropTable;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Coerce a property value or attribute string to the spec's type. `null`/`undefined` → default. */
export function coerceProp(spec: PropSpec, value: unknown): unknown {
  if (spec.coerce) return value === null ? spec.coerce(spec.default) : spec.coerce(value);
  if (value === null || value === undefined) return spec.default;
  switch (spec.type) {
    case "boolean":
      return typeof value === "string" ? value !== "false" : Boolean(value);
    case "number": {
      const n = typeof value === "number" ? value : Number(value);
      return Number.isFinite(n) ? n : spec.default;
    }
    case "date":
      if (value instanceof Date) return Number.isNaN(value.getTime()) ? spec.default : value;
      return typeof value === "string" ? (parseISODate(value) ?? spec.default) : spec.default;
    case "json":
      if (typeof value !== "string") return value;
      try {
        return JSON.parse(value);
      } catch {
        return spec.default;
      }
    case "enum":
      return spec.values?.includes(value) ? value : spec.default;
    case "function":
      return typeof value === "function" ? value : spec.default;
    default:
      return String(value);
  }
}

export interface ElementDefinition<P extends PropTable> {
  /** Svelte component; receives the table's props plus `ElementContext` (and `staticProps`). */
  component: Component<never>;
  /** Element-specific properties; merged with `COMMON_PROPS`. */
  props?: P;
  /** Fixed props for the component that are not exposed on the element. */
  staticProps?: Record<string, unknown>;
  /** Component exports forwarded as element methods: names, or `{ elementMethod: "componentExport" }`. */
  methods?: readonly string[] | Record<string, string>;
  /** Read-only properties with their initial values; only the component changes them (via `set`). */
  readonly?: Record<string, unknown>;
  /**
   * Participate in forms through `ElementInternals` (value, validity, `<fieldset disabled>`, form reset).
   * Form reset restores the `value` attribute.
   */
  formAssociated?: boolean;
}

/** Build the element class for `definition` and register it as `tag` (once). */
export function defineCalendarElement<P extends PropTable>(tag: string, definition: ElementDefinition<P>) {
  const table: PropTable = { ...COMMON_PROPS, ...definition.props };
  const attrToProp = new Map<string, string>();
  for (const [name, spec] of Object.entries(table)) {
    if (spec.attribute !== false) attrToProp.set(spec.attribute ?? kebab(name), name);
  }

  class CalendarElement extends HTMLElement {
    static observedAttributes = [...attrToProp.keys()];
    static formAssociated = !!definition.formAssociated;

    #app: Record<string, unknown> | null = null;
    #props: Record<string, unknown>;

    static {
      // Generated accessors live in the class body so they can reach the private state.
      for (const [name, spec] of Object.entries(table)) {
        Object.defineProperty(this.prototype, name, {
          configurable: true,
          enumerable: true,
          get(this: CalendarElement) {
            return this.#props[name];
          },
          set(this: CalendarElement, value: unknown) {
            const next = coerceProp(spec, value);
            this.#props[name] = next;
            if (spec.reflect && spec.attribute !== false) {
              const attr = spec.attribute ?? kebab(name);
              if (spec.type === "boolean") this.toggleAttribute(attr, !!next);
              else if (next === null || next === undefined || next === "") this.removeAttribute(attr);
              else if (this.getAttribute(attr) !== String(next)) this.setAttribute(attr, String(next));
            }
          },
        });
      }
      for (const name of Object.keys(definition.readonly ?? {})) {
        Object.defineProperty(this.prototype, name, {
          configurable: true,
          enumerable: true,
          get(this: CalendarElement) {
            return this.#props[name];
          },
        });
      }
      const methods = Array.isArray(definition.methods)
        ? definition.methods.map((m) => [m, m])
        : Object.entries(definition.methods ?? {});
      for (const [method, exported] of methods) {
        Object.defineProperty(this.prototype, method, {
          configurable: true,
          writable: true,
          value(this: CalendarElement, ...args: unknown[]) {
            if (this.#app) flushSync(); // pending mount effects (e.g. bind:this) must have run
            const fn = this.#app?.[exported];
            return typeof fn === "function" ? fn(...args) : undefined;
          },
        });
      }
    }

    constructor() {
      super();
      const initial: Record<string, unknown> = { ...definition.staticProps, ...definition.readonly };
      for (const [name, spec] of Object.entries(table)) initial[name] = coerceProp(spec, spec.default);
      initial.host = this;
      initial.emit = (name: string, detail?: unknown) =>
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
      initial.set = (name: string, value: unknown) => {
        this.#props[name] = name in table ? coerceProp(table[name], value) : value;
      };
      initial.internals =
        definition.formAssociated && typeof this.attachInternals === "function" ? this.attachInternals() : null;
      initial.formDisabled = false;
      this.#props = createReactiveProps(initial);

      // Properties assigned before the element was upgraded shadow the accessors; replay them.
      for (const name of Object.keys(table)) {
        if (Object.hasOwn(this, name)) {
          const value = (this as unknown as Record<string, unknown>)[name];
          delete (this as unknown as Record<string, unknown>)[name];
          (this as unknown as Record<string, unknown>)[name] = value;
        }
      }
    }

    attributeChangedCallback(attr: string, _old: string | null, value: string | null) {
      const name = attrToProp.get(attr);
      if (name) this.#props[name] = coerceProp(table[name], value);
    }

    formDisabledCallback(disabled: boolean) {
      this.#props.formDisabled = disabled;
    }

    formResetCallback() {
      if ("value" in table) this.#props.value = coerceProp(table.value, this.getAttribute("value"));
    }

    formStateRestoreCallback(state: unknown) {
      if ("value" in table && typeof state === "string") this.#props.value = coerceProp(table.value, state);
    }

    connectedCallback() {
      if (this.#app) return;
      this.#app = mount(definition.component as Component<Record<string, unknown>>, {
        target: this,
        props: this.#props,
      });
      // No flushSync() here: the element may be connected while a host Svelte app is rendering, and flushing
      // from inside its effects breaks the inner app's reactivity. Methods flush on demand instead.
    }

    disconnectedCallback() {
      if (this.#app) {
        void unmount(this.#app);
        this.#app = null;
      }
    }
  }

  defineElement(tag, CalendarElement);
  return CalendarElement;
}
