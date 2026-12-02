import { flushSync, tick } from "svelte";
import { fireEvent, render } from "@testing-library/svelte";
import PopupHarness from "../fixtures/PopupHarness.svelte";
import { getFocusable } from "../../src/components/ui/popup/focus";

async function openPopup() {
  const onclose = vi.fn();
  const onouterkey = vi.fn();
  const utils = render(PopupHarness, { onclose, onouterkey });
  const trigger = utils.getByText("trigger");
  trigger.focus();
  await fireEvent.click(trigger);
  await tick();
  await Promise.resolve(); // initial focus runs in a microtask
  return { ...utils, trigger, onclose, onouterkey, panel: () => document.querySelector<HTMLElement>(".ec-popup") };
}

describe("popup layer (PRD §8.4, A11Y-3)", () => {
  it("opens as a labelled modal dialog in the top layer (or fallback) and focuses the first control", async () => {
    const { panel, getByRole } = await openPopup();
    expect(getByRole("dialog", { name: "Test popup" })).toBe(panel());
    expect(panel()!.getAttribute("aria-modal")).toBe("true");
    const topLayer = panel()!.getAttribute("popover") === "manual" || panel()!.classList.contains("ec-popup-fallback");
    expect(topLayer).toBe(true);
    expect(document.activeElement).toHaveClass("first");
  });

  it("traps Tab and Shift+Tab", async () => {
    const { panel } = await openPopup();
    const last = panel()!.querySelector<HTMLElement>(".last")!;
    last.focus();
    await fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toHaveClass("first");
    await fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toHaveClass("last");
  });

  it("closes on Escape without letting the key reach surrounding dialogs, and restores focus", async () => {
    const { panel, onclose, onouterkey, trigger } = await openPopup();
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    flushSync();
    expect(onclose).toHaveBeenCalledWith("escape");
    expect(onouterkey).not.toHaveBeenCalledWith("Escape");
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on outside pointerdown but not on the anchor or inside", async () => {
    const { panel, onclose, getByText } = await openPopup();
    await fireEvent.pointerDown(panel()!.querySelector(".last")!);
    await fireEvent.pointerDown(getByText("trigger"));
    expect(onclose).not.toHaveBeenCalled();
    await fireEvent.pointerDown(getByText("elsewhere"));
    flushSync();
    expect(onclose).toHaveBeenCalledWith("outside");
    expect(panel()).toBeNull();
  });

  it("re-positions when its content changes size (hook content, images — SC-7, TASKS 2.9)", async () => {
    const observed: Element[] = [];
    class FakeResizeObserver {
      observe(el: Element) {
        observed.push(el);
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    try {
      const { panel } = await openPopup();
      expect(observed).toContain(panel());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("getFocusable skips disabled, hidden and inert elements", () => {
    const box = document.createElement("div");
    box.innerHTML = `<button>a</button><button disabled>b</button><input type="hidden"><span tabindex="0">c</span>
      <span tabindex="-1">d</span><div inert><button>e</button></div><a href="#">f</a><button aria-hidden="true">g</button>`;
    expect(getFocusable(box).map((el) => el.textContent)).toEqual(["a", "c", "f"]);
  });
});
