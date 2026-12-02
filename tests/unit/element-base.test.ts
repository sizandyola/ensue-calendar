import { flushSync } from "svelte";
import { coerceProp, defineCalendarElement } from "../../src/elements/base";
import ElementProbe from "../fixtures/ElementProbe.svelte";

const tag = "ec-test-probe";
defineCalendarElement(tag, {
  component: ElementProbe,
  staticProps: { fixed: "static-value" },
  methods: ["open"],
  props: {
    label: { type: "string", default: "none" },
    count: { type: "number", default: 0 },
    enabled: { type: "boolean", default: false },
    when: { type: "date", default: null },
    data: { type: "json", default: null },
    mode: { type: "enum", default: "a", values: ["a", "b"] },
    callback: { type: "string", default: undefined, attribute: false },
  },
});

type Probe = HTMLElement & Record<string, unknown> & { open(n?: number): number };
const text = (el: Element, id: string) => el.querySelector(`[data-testid="${id}"]`)!.textContent;

function create(html = `<${tag}></${tag}>`): Probe {
  document.body.innerHTML = html;
  flushSync();
  return document.body.firstElementChild as Probe;
}

describe("custom-element base (PRD §8.3)", () => {
  afterEach(() => document.body.replaceChildren());

  it("observes kebab-case attributes for every attribute-backed prop", () => {
    const ctor = customElements.get(tag) as unknown as { observedAttributes: string[] };
    expect(ctor.observedAttributes).toEqual(
      expect.arrayContaining(["theme", "locale", "first-day-of-week", "labels", "label", "count", "when", "mode"]),
    );
    expect(ctor.observedAttributes).not.toContain("callback");
  });

  it("renders defaults and static props into light DOM", () => {
    const el = create();
    expect(el.shadowRoot).toBeNull();
    expect(text(el, "label")).toBe("none");
    expect(text(el, "theme")).toBe("auto");
    expect(text(el, "static")).toBe("static-value");
    expect(el.fixed).toBeUndefined(); // static props are not exposed
  });

  it("parses attributes by type", () => {
    const el = create(
      `<${tag} label="hi" count="3" enabled when="2026-03-05" data='{"a":1}' mode="b" first-day-of-week="1"></${tag}>`,
    );
    expect(text(el, "label")).toBe("hi");
    expect(el.count).toBe(3);
    expect(el.enabled).toBe(true);
    expect(el.when).toEqual(new Date(2026, 2, 5));
    expect(el.data).toEqual({ a: 1 });
    expect(el.mode).toBe("b");
    expect(el.firstDayOfWeek).toBe(1);
  });

  it("falls back to defaults for invalid or removed attributes", () => {
    const el = create(`<${tag} count="x" when="nope" data="{bad" mode="z" enabled="false" theme="neon"></${tag}>`);
    expect(el.count).toBe(0);
    expect(el.when).toBeNull();
    expect(el.data).toBeNull();
    expect(el.mode).toBe("a");
    expect(el.enabled).toBe(false);
    expect(el.theme).toBe("auto");
    el.setAttribute("label", "x");
    el.removeAttribute("label");
    expect(el.label).toBe("none");
  });

  it("updates the mounted component in place from attributes and properties", () => {
    const el = create();
    const node = el.querySelector(".probe");
    el.setAttribute("label", "from-attr");
    flushSync();
    expect(text(el, "label")).toBe("from-attr");
    el.label = "from-prop";
    el.count = "7";
    el.firstDayOfWeek = "locale";
    flushSync();
    expect(text(el, "label")).toBe("from-prop");
    expect(text(el, "count")).toBe("7");
    expect(text(el, "fdow")).toBe("locale");
    expect(el.querySelector(".probe")).toBe(node); // not remounted
  });

  it("accepts Date objects and rejects invalid ones", () => {
    const el = create();
    const date = new Date(2026, 0, 2);
    el.when = date;
    expect(el.when).toBe(date);
    el.when = new Date("nope");
    expect(el.when).toBeNull();
  });

  it("replays properties set before upgrade", () => {
    const upgradeTag = "ec-test-late";
    const el = document.createElement(upgradeTag) as Probe;
    el.label = "early";
    document.body.append(el);
    defineCalendarElement(upgradeTag, { component: ElementProbe, props: { label: { type: "string", default: "" } } });
    flushSync();
    expect(text(el, "label")).toBe("early");
    expect(Object.hasOwn(el, "label")).toBe(false);
  });

  it("unmounts on disconnect and remounts with the same state on reconnect", () => {
    const el = create();
    el.label = "kept";
    el.remove();
    flushSync();
    expect(el.querySelector(".probe")).toBeNull();
    document.body.append(el);
    flushSync();
    expect(text(el, "label")).toBe("kept");
  });

  it("forwards declared methods to the component", () => {
    const el = create();
    expect(el.open(2)).toBe(2);
    flushSync();
    expect(el.querySelector(".probe")).toHaveAttribute("data-opened", "2");
    el.remove();
    expect(el.open()).toBeUndefined(); // not mounted
  });

  it("emits bubbling, composed, cancelable CustomEvents", () => {
    const el = create();
    const listener = vi.fn((e: Event) => e.preventDefault());
    document.body.addEventListener("probe-click", listener);
    el.querySelector("button")!.click();
    const event = listener.mock.calls[0][0] as CustomEvent;
    expect(event.detail).toEqual({ at: 1 });
    expect(event.bubbles && event.composed && event.cancelable).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    document.body.removeEventListener("probe-click", listener);
  });

  it("ignores a second registration of the same tag (PK-9)", () => {
    const first = customElements.get(tag);
    defineCalendarElement(tag, { component: ElementProbe });
    expect(customElements.get(tag)).toBe(first);
  });

  it("coerceProp handles every type", () => {
    expect(coerceProp({ type: "boolean", default: false }, "")).toBe(true);
    expect(coerceProp({ type: "boolean", default: false }, 0)).toBe(false);
    expect(coerceProp({ type: "number", default: 1 }, null)).toBe(1);
    expect(coerceProp({ type: "string", default: "" }, 5)).toBe("5");
    expect(coerceProp({ type: "json", default: null }, { a: 1 })).toEqual({ a: 1 });
    expect(coerceProp({ type: "date", default: null }, 123)).toBeNull();
  });
});
