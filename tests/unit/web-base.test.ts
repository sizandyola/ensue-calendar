import { CalendarComponent, type BaseOptions } from "../../packages/web/src/base";
import { resolveTarget } from "../../packages/web/src/resolve-target";

// A minimal element standing in for the core elements.
class FakeElement extends HTMLElement {
  label = "default";
  opened = 0;
  open(times = 1) {
    this.opened += times;
    return this.opened;
  }
}
customElements.define("ec-fake", FakeElement);

interface FakeOptions {
  label?: string;
  onChange?: (detail: { value: string }) => void;
  onOpen?: () => void;
}

class Fake extends CalendarComponent<FakeOptions> {
  constructor(options: FakeOptions & BaseOptions) {
    super("ec-fake", { onChange: "change", onOpen: "open" }, options);
  }
  open(times?: number) {
    return this.call<number>("open", times);
  }
  getLabel() {
    return this.get<string>("label");
  }
}

const emit = (el: Element, name: string, detail?: unknown) =>
  el.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));

describe("Web base class (WR-1)", () => {
  beforeEach(() => {
    document.body.innerHTML = `<div id="host"></div>`;
  });

  it("creates the element in a target given as selector or element", () => {
    const a = new Fake({ target: "#host", className: "mine" });
    expect(a.element.parentElement!.id).toBe("host");
    expect(a.element).toHaveClass("mine");
    const b = new Fake({ target: document.getElementById("host")! });
    expect(document.querySelectorAll("ec-fake")).toHaveLength(2);
    b.destroy();
  });

  it("fails loudly for a selector that matches nothing", () => {
    expect(() => new Fake({ target: "#missing" })).toThrow(/no element matches target "#missing"/);
    expect(() => resolveTarget("#missing")).toThrow();
  });

  it("maps options to element properties and update() changes them", () => {
    const c = new Fake({ target: "#host", label: "first" });
    expect(c.getLabel()).toBe("first");
    c.update({ label: "second" });
    expect((c.element as FakeElement).label).toBe("second");
  });

  it("maps on* callbacks to DOM events with event.detail, replaceable and removable", () => {
    const first = vi.fn();
    const second = vi.fn();
    const c = new Fake({ target: "#host", onChange: first });
    emit(c.element, "change", { value: "a" });
    expect(first).toHaveBeenCalledWith({ value: "a" }, expect.any(CustomEvent));
    c.update({ onChange: second });
    emit(c.element, "change", { value: "b" });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith({ value: "b" }, expect.any(CustomEvent));
    c.update({ onChange: undefined });
    emit(c.element, "change", { value: "c" });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("ignores events bubbling from nested elements", () => {
    const onChange = vi.fn();
    const c = new Fake({ target: "#host", onChange });
    const child = document.createElement("span");
    c.element.append(child);
    emit(child, "change", { value: "nested" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("forwards element methods", () => {
    const c = new Fake({ target: "#host" });
    expect(c.open(2)).toBe(2);
  });

  it("destroy() removes the element and listeners; further use throws", () => {
    const onChange = vi.fn();
    const c = new Fake({ target: "#host", onChange });
    const el = c.element;
    c.destroy();
    c.destroy();
    expect(el.isConnected).toBe(false);
    emit(el, "change", {});
    expect(onChange).not.toHaveBeenCalled();
    expect(() => c.update({ label: "x" })).toThrow(/destroyed/);
    expect(() => c.open()).toThrow(/destroyed/);
  });
});
