import { flushSync } from "svelte";
import { defineElement } from "../../src/elements/define";
import "../../src/entries/index";
import { ELEMENT_TAGS } from "../../src/types";

describe("custom elements", () => {
  afterEach(() => document.body.replaceChildren());

  it.each(Object.values(ELEMENT_TAGS))("registers <%s>", (tag) => {
    expect(customElements.get(tag)).toBeDefined();
  });

  it("ignores a second registration of the same tag (PK-9)", () => {
    const existing = customElements.get("ensue-date-picker");
    expect(() => defineElement("ensue-date-picker", class extends HTMLElement {})).not.toThrow();
    expect(customElements.get("ensue-date-picker")).toBe(existing);
  });

  it("renders into light DOM and unmounts on disconnect", () => {
    const el = document.createElement("ensue-date-picker");
    document.body.append(el);
    flushSync();
    expect(el.querySelector(".ec-root")).toBeInTheDocument();

    el.remove();
    flushSync();
    expect(el.querySelector(".ec-root")).toBeNull();
  });

  it("updates the theme in place from attribute and property", () => {
    const el = document.createElement("ensue-scheduler");
    document.body.append(el);
    flushSync();
    const root = el.querySelector(".ec-root")!;
    expect(root).toHaveClass("ec-theme-auto");

    el.setAttribute("theme", "dark");
    flushSync();
    expect(el.querySelector(".ec-root")).toBe(root); // same node: updated, not remounted
    expect(root).toHaveClass("ec-theme-dark");

    el.theme = "light";
    flushSync();
    expect(root).toHaveClass("ec-theme-light");

    el.theme = "bogus" as never;
    flushSync();
    expect(root).toHaveClass("ec-theme-auto");
  });
});
