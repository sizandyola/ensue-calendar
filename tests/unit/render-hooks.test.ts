import { flushSync, tick } from "svelte";
import { render } from "@testing-library/svelte";
import HookHarness from "../fixtures/HookHarness.svelte";
import type { RenderHook } from "../../src/types";

type Ctx = { title: string };

function plainDomHook() {
  const cleanup = vi.fn();
  const hook = vi.fn<RenderHook<Ctx>>((ctx, container) => {
    const p = document.createElement("p");
    p.className = "custom";
    p.textContent = `Custom ${ctx.title}`;
    container.append(p);
    return cleanup;
  });
  return { hook, cleanup };
}

describe("render-hook contract (PRD §8.5)", () => {
  it("renders the built-in fallback when no hook is set", () => {
    const { container } = render(HookHarness, { hook: null });
    expect(container.querySelector(".fallback")).toHaveTextContent("Default a");
  });

  it("calls a plain-DOM hook with the context and an empty container", () => {
    const { hook } = plainDomHook();
    const { container } = render(HookHarness, { hook });
    flushSync();
    expect(hook).toHaveBeenCalledTimes(1);
    expect(hook.mock.calls[0][0]).toEqual({ title: "a" });
    expect(container.querySelector(".custom")).toHaveTextContent("Custom a");
    expect(container.querySelector(".fallback")).toBeNull();
  });

  it("cleans up and re-runs when the context object changes", async () => {
    const { hook, cleanup } = plainDomHook();
    const { container, rerender } = render(HookHarness, { hook });
    flushSync();
    await rerender({ hook, context: { title: "b" } });
    await tick();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(hook).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll(".custom")).toHaveLength(1); // container emptied before re-run
    expect(container.querySelector(".custom")).toHaveTextContent("Custom b");
  });

  it("cleans up on unmount (popup closed / element removed)", async () => {
    const { hook, cleanup } = plainDomHook();
    const { rerender, unmount } = render(HookHarness, { hook });
    flushSync();
    await rerender({ hook, visible: false });
    await tick();
    expect(cleanup).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("switches back to the fallback when the hook is removed", async () => {
    const { hook, cleanup } = plainDomHook();
    const { container, rerender } = render(HookHarness, { hook });
    flushSync();
    await rerender({ hook: null });
    await tick();
    expect(cleanup).toHaveBeenCalled();
    expect(container.querySelector(".fallback")).toBeInTheDocument();
  });

  it("contains hook errors", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const hook: RenderHook<Ctx> = () => {
      throw new Error("boom");
    };
    expect(() => render(HookHarness, { hook })).not.toThrow();
    flushSync();
    expect(error).toHaveBeenCalledWith("[ensue-calendar] render hook failed:", expect.any(Error));
    error.mockRestore();
  });
});
