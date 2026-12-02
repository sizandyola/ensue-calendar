/**
 * Base for the component classes (PRD WR-1): creates the custom element inside `target`, maps options to
 * element properties and `on*` callbacks to DOM events, and tears everything down in `destroy()`.
 * Component classes (DatePicker, …) extend it with their options type, event map and methods.
 */
import { resolveTarget, type MountTarget } from "./resolve-target";

export interface BaseOptions {
  /** Element or CSS selector the component is appended to. */
  target: MountTarget;
  /** Extra CSS class(es) on the custom element. */
  className?: string;
}

/** `on*` option name → DOM event name, e.g. `{ onChange: "change" }`. Handlers receive `event.detail`. */
export type EventMap = Record<string, string>;

type Handler = (detail: unknown, event: CustomEvent) => void;

export class CalendarComponent<Options extends object = Record<string, unknown>> {
  /** The custom element this instance controls. */
  readonly element: HTMLElement;
  readonly #events: EventMap;
  readonly #handlers = new Map<string, Handler>();
  readonly #listeners = new Map<string, EventListener>();
  #destroyed = false;

  constructor(tag: string, events: EventMap, options: Options & BaseOptions) {
    const { target, className, ...rest } = options;
    const host = resolveTarget(target);
    this.#events = events;
    this.element = host.ownerDocument.createElement(tag);
    if (className) this.element.className = className;
    this.update(rest as Partial<Options>);
    host.append(this.element);
  }

  /** Change options after creation; `undefined` resets a property to its default, removes a handler. */
  update(options: Partial<Options>): void {
    this.#assertAlive();
    for (const [key, value] of Object.entries(options)) {
      const eventName = this.#events[key];
      if (eventName) this.#setHandler(eventName, value as Handler | undefined);
      else (this.element as unknown as Record<string, unknown>)[key] = value;
    }
  }

  /** Remove the element and every listener. Safe to call twice. */
  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    for (const [name, listener] of this.#listeners) this.element.removeEventListener(name, listener);
    this.#listeners.clear();
    this.#handlers.clear();
    this.element.remove();
  }

  /** Call an element method (e.g. `open`) — for subclasses. */
  protected call<T = unknown>(method: string, ...args: unknown[]): T | undefined {
    this.#assertAlive();
    const fn = (this.element as unknown as Record<string, unknown>)[method];
    return typeof fn === "function" ? (fn.apply(this.element, args) as T) : undefined;
  }

  /** Read an element property — for subclasses (`getValue()`). */
  protected get<T = unknown>(property: string): T {
    return (this.element as unknown as Record<string, T>)[property];
  }

  #setHandler(eventName: string, handler: Handler | undefined) {
    if (typeof handler !== "function") {
      this.#handlers.delete(eventName);
      return;
    }
    this.#handlers.set(eventName, handler);
    if (!this.#listeners.has(eventName)) {
      const listener = (event: Event) => {
        if (event.target !== this.element) return; // ignore events bubbling from nested elements
        this.#handlers.get(eventName)?.((event as CustomEvent).detail, event as CustomEvent);
      };
      this.#listeners.set(eventName, listener);
      this.element.addEventListener(eventName, listener);
    }
  }

  #assertAlive() {
    if (this.#destroyed) throw new Error("@ensue/calendar-web: component was destroyed");
  }
}
