import { flushSync, tick } from "svelte";
import { fireEvent } from "@testing-library/svelte";
import "../../src/elements/scheduler";
import type { CalendarEvent } from "../../src/lib/scheduler";
import { cellDateText } from "../../src/components/scheduler/context";
import { resolveCalendarConfig } from "../../src/lib/config/defaults";

type Sched = HTMLElement & Record<string, unknown>;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const events: CalendarEvent[] = [
  {
    id: 1,
    title: "Standup",
    start: at(2026, 3, 11, 9),
    end: at(2026, 3, 11, 9, 30),
    location: "Room 1",
    description: "Daily",
  },
  { id: 2, title: "Locked", start: at(2026, 3, 12, 11), end: at(2026, 3, 12, 12), isReadonly: true },
  { id: 3, title: "Holiday", start: at(2026, 3, 13), end: at(2026, 3, 14), allDay: true },
];

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
  flushSync();
}
async function create(attrs = `date="2026-03-11"`, setup?: (el: Sched) => void): Promise<Sched> {
  document.body.innerHTML = `<ensue-scheduler ${attrs}></ensue-scheduler>`;
  const el = document.querySelector("ensue-scheduler") as unknown as Sched;
  el.events = events;
  setup?.(el);
  await settle();
  return el;
}
const q = <T extends Element = HTMLElement>(el: Element, sel: string) => el.querySelector<T>(sel as never) as T;
const button = (root: Element, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent!.trim()) === name,
  )!;
const popup = (el: Sched) => q(el, ".ec-quick-popup");
const dialog = (el: Sched, cls: string) => q<HTMLDialogElement>(el, `dialog.${cls}`);
const listen = (el: Sched, name: string) => {
  const fn = vi.fn();
  el.addEventListener(name, fn);
  return fn;
};

describe("quick popups (SC-7) and events (SC-10)", () => {
  it("cell click opens the cell popup; Save emits createrequest with the slot", async () => {
    const create_ = vi.fn();
    const el = await create();
    el.addEventListener("createrequest", create_);
    await fireEvent.click(q(el, '[data-slot="2026-03-12T14:00"]'));
    await settle();
    expect(popup(el)).toHaveAccessibleName("New event");
    const input = q<HTMLInputElement>(popup(el), ".ec-quick-title");
    expect(document.activeElement).toBe(input);
    expect(button(popup(el), "Save")).toBeDisabled();
    await fireEvent.input(input, { target: { value: "Lunch" } });
    await fireEvent.click(button(popup(el), "Save"));
    await settle();
    expect(create_.mock.calls[0][0].detail.event).toEqual({
      title: "Lunch",
      start: at(2026, 3, 12, 14),
      end: at(2026, 3, 12, 14, 30),
      allDay: false,
    });
    expect(popup(el)).toBeNull();
  });

  it("'More details' opens the editor prefilled with the title", async () => {
    const el = await create();
    await fireEvent.click(q(el, '[data-slot="2026-03-12T14:00"]'));
    await settle();
    await fireEvent.input(q(popup(el), ".ec-quick-title"), { target: { value: "Planning" } });
    await fireEvent.click(button(popup(el), "More details"));
    await settle();
    const editor = dialog(el, "ec-editor");
    expect(editor.open).toBe(true);
    expect(editor).toHaveAccessibleName("New event");
    expect(q<HTMLInputElement>(editor, 'input[name="title"]').value).toBe("Planning");
    expect(button(editor, "Delete")).toBeUndefined(); // new events cannot be deleted
  });

  it("event click shows details with Edit / Delete / Close; cancelable via preventDefault", async () => {
    const el = await create();
    const onClick = listen(el, "eventclick");
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    expect(onClick.mock.calls[0][0].detail.event.id).toBe(1);
    expect(popup(el)).toHaveAccessibleName("Event details");
    expect(popup(el)).toHaveTextContent("Standup");
    expect(popup(el)).toHaveTextContent("3/11/2026 9:00 AM – 9:30 AM"); // date shown for same-day events
    expect(popup(el)).toHaveClass("ec-quick-popup-event"); // full-bleed header
    expect(q(popup(el), ".ec-quick-event-header")).toHaveTextContent("Standup");
    expect(
      [...q(popup(el), ".ec-quick-event-actions").querySelectorAll("button")].map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Edit", "Delete", "Close"]);
    expect(popup(el)).toHaveTextContent("Room 1");
    expect(popup(el)).toHaveTextContent("Daily");
    await fireEvent.click(button(popup(el), "Close"));
    await settle();
    expect(popup(el)).toBeNull();
    el.addEventListener("eventclick", (e) => e.preventDefault());
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    expect(popup(el)).toBeNull();
  });

  it("new-event popup: icon + date line, close button; icon and text are configurable (SC-7)", async () => {
    const el = await create(`date="2026-03-11" view="month"`);
    await fireEvent.click(q(el, '.ec-month-cell[data-date="2026-03-20"]'));
    await settle();
    // The title field shares the editor's input style.
    expect(q(popup(el), ".ec-quick-title")).toHaveClass("ec-input");
    const date = q(popup(el), ".ec-quick-cell-date");
    expect(date).toHaveTextContent("March 20, 2026 (All day)");
    expect(date.querySelector(".ec-icon")).not.toBeNull();
    await fireEvent.click(button(popup(el), "Close"));
    await settle();
    expect(popup(el)).toBeNull();

    el.showCellPopupIcon = false;
    el.cellPopupDateText = (c: { start: Date; allDay: boolean }) => `${c.start.getDate()} / ${c.allDay}`;
    await settle();
    await fireEvent.click(q(el, '.ec-month-cell[data-date="2026-03-20"]'));
    await settle();
    expect(q(popup(el), ".ec-quick-cell-date")).toHaveTextContent("20 / true");
    expect(q(popup(el), ".ec-quick-cell-date .ec-icon")).toBeNull();
  });

  it("new-event popup date line covers day ranges and times", () => {
    const config = resolveCalendarConfig({});
    expect(cellDateText(at(2026, 3, 9), at(2026, 3, 10), true, config)).toBe("March 9, 2026 (All day)");
    expect(cellDateText(at(2026, 3, 9), at(2026, 3, 12), true, config)).toBe(
      "March 9, 2026 - March 11, 2026 (All day)",
    );
    expect(cellDateText(at(2026, 3, 9, 13), at(2026, 3, 9, 14, 30), false, config)).toBe(
      "March 9, 2026 (1:00 PM - 2:30 PM)",
    );
    expect(cellDateText(at(2026, 3, 9, 13), at(2026, 3, 10), false, config)).toBe("March 9, 2026 (1:00 PM - 12:00 AM)");
  });

  it("cellclick can be cancelled too", async () => {
    const el = await create();
    el.addEventListener("cellclick", (e) => e.preventDefault());
    await fireEvent.click(q(el, '[data-slot="2026-03-12T14:00"]'));
    await settle();
    expect(popup(el)).toBeNull();
  });

  it("'+N more' lists the day's events; choosing one opens its popup", async () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      id: 10 + i,
      title: `E${i}`,
      start: at(2026, 3, 18, 8 + i),
      end: at(2026, 3, 18, 9 + i),
    }));
    const el = await create(`date="2026-03-11" view="month"`, (e) => (e.events = many));
    await fireEvent.click(q(el, ".ec-month-more"));
    await settle();
    expect(popup(el)).toHaveAccessibleName("Events on March 18, 2026");
    expect(popup(el).querySelectorAll(".ec-event")).toHaveLength(5);
    await fireEvent.click(popup(el).querySelectorAll(".ec-event")[4]);
    await settle();
    expect(popup(el)).toHaveTextContent("E4");
  });
});

describe("editor (SC-8) and delete confirmation (SC-9)", () => {
  async function openEditorFor(el: Sched, id: number) {
    await fireEvent.click(q(el, `[data-event-id="${id}"]`));
    await settle();
    await fireEvent.click(button(popup(el), "Edit"));
    await settle();
    return dialog(el, "ec-editor");
  }

  it("edits an event: required title, end after start, Save emits updaterequest with previous", async () => {
    const onUpdate = listen(await create(), "updaterequest");
    const el = document.querySelector("ensue-scheduler") as unknown as Sched;
    el.addEventListener("updaterequest", onUpdate);
    const editor = await openEditorFor(el, 1);
    expect(editor).toHaveAccessibleName("Edit event");
    const title = q<HTMLInputElement>(editor, 'input[name="title"]');
    expect(title.value).toBe("Standup");
    await fireEvent.input(title, { target: { value: " " } });
    await settle();
    expect(button(editor, "Save")).toBeDisabled();
    await fireEvent.input(title, { target: { value: "Standup v2" } });
    const end = q<HTMLElement & { value: Date }>(editor, "ensue-date-time-picker.ec-editor-end");
    end.value = at(2026, 3, 11, 8);
    end.dispatchEvent(new CustomEvent("change", { detail: { value: at(2026, 3, 11, 8) }, bubbles: true }));
    await settle();
    expect(q(editor, ".ec-editor-error")).toHaveTextContent("End must be after start");
    expect(button(editor, "Save")).toBeDisabled();
    end.dispatchEvent(new CustomEvent("change", { detail: { value: at(2026, 3, 11, 10) }, bubbles: true }));
    await fireEvent.input(q(editor, 'input[name="location"]'), { target: { value: "Room 2" } });
    await settle();
    await fireEvent.click(button(editor, "Save"));
    await settle();
    const detail = onUpdate.mock.calls[0][0].detail;
    expect(detail.event).toMatchObject({ id: 1, title: "Standup v2", end: at(2026, 3, 11, 10), location: "Room 2" });
    expect(detail.previous).toMatchObject({ id: 1, title: "Standup" });
    expect(dialog(el, "ec-editor").open).toBe(false);
  });

  it("orders start, all-day toggle, end; all-day keeps a start date only (SC-8)", async () => {
    const el = await create();
    const onUpdate = listen(el, "updaterequest");
    const editor = await openEditorFor(el, 1);
    // Timed: start, then the toggle, then the end below it.
    const order = () =>
      [...editor.querySelectorAll(".ec-editor-start, .ec-editor-check, .ec-editor-end")].map((n) =>
        n.classList.contains("ec-editor-check") ? "allDay" : n.classList.contains("ec-editor-start") ? "start" : "end",
      );
    expect(order()).toEqual(["start", "allDay", "end"]);
    expect(q(editor, ".ec-editor-start").tagName).toBe("ENSUE-DATE-TIME-PICKER");
    await fireEvent.click(q(editor, 'input[type="checkbox"]'));
    await settle();
    // All day: a start date only, no end field.
    expect(order()).toEqual(["start", "allDay"]);
    expect(q(editor, ".ec-editor-start").tagName).toBe("ENSUE-DATE-PICKER");
    expect(editor.querySelector(".ec-editor-end")).toBeNull();
    await fireEvent.click(button(editor, "Save"));
    expect(onUpdate.mock.calls[0][0].detail.event).toMatchObject({
      allDay: true,
      start: at(2026, 3, 11),
      end: at(2026, 3, 12),
    });
  });

  it("an all-day event keeps its length in days when its start moves (no end field)", async () => {
    const el = await create(`date="2026-03-11"`, (e) => {
      e.events = [{ id: 7, title: "Trip", start: at(2026, 3, 11), end: at(2026, 3, 14), allDay: true }];
    });
    const onUpdate = listen(el, "updaterequest");
    const editor = await openEditorFor(el, 7);
    const start = q<HTMLElement & { value: Date }>(editor, ".ec-editor-start");
    start.dispatchEvent(new CustomEvent("change", { detail: { value: at(2026, 3, 16) }, bubbles: true }));
    await settle();
    await fireEvent.click(button(editor, "Save"));
    expect(onUpdate.mock.calls[0][0].detail.event).toMatchObject({ start: at(2026, 3, 16), end: at(2026, 3, 19) });
  });

  it("delete from the popup asks for confirmation, then emits deleterequest", async () => {
    const el = await create();
    const onDelete = listen(el, "deleterequest");
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    await fireEvent.click(button(popup(el), "Delete"));
    await settle();
    const confirm = dialog(el, "ec-confirm");
    expect(confirm.open).toBe(true);
    expect(confirm).toHaveAttribute("role", "alertdialog");
    expect(confirm).toHaveTextContent("Delete this event?");
    await fireEvent.click(button(confirm, "Cancel"));
    await settle();
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    await fireEvent.click(button(popup(el), "Delete"));
    await settle();
    await fireEvent.click(q(dialog(el, "ec-confirm"), ".ec-confirm-delete"));
    await settle();
    expect(onDelete.mock.calls[0][0].detail.event.id).toBe(1);
  });

  it("confirmDelete overrides the built-in confirmation; editor Delete works too", async () => {
    const confirmDelete = vi.fn(async () => true);
    const el = await create(`date="2026-03-11"`, (e) => (e.confirmDelete = confirmDelete));
    const onDelete = listen(el, "deleterequest");
    const editor = await openEditorFor(el, 1);
    await fireEvent.click(button(editor, "Delete"));
    await settle();
    expect(confirmDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    expect(onDelete).toHaveBeenCalled();
    expect(dialog(el, "ec-confirm").open).toBe(false);
  });

  it("Esc cancels the editor", async () => {
    const el = await create();
    const editor = await openEditorFor(el, 1);
    await fireEvent.keyDown(editor, { key: "Escape" });
    await settle();
    expect(dialog(el, "ec-editor").open).toBe(false);
  });
});

describe("read-only (SC-15)", () => {
  it("read-only scheduler: no cell popup, event popup has only Close", async () => {
    const el = await create(`date="2026-03-11" readonly`);
    const onCell = listen(el, "cellclick");
    await fireEvent.click(q(el, '[data-slot="2026-03-12T14:00"]'));
    await settle();
    expect(onCell).toHaveBeenCalled();
    expect(popup(el)).toBeNull();
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    expect(button(popup(el), "Edit")).toBeUndefined();
    expect(button(popup(el), "Delete")).toBeUndefined();
    expect(button(popup(el), "Close")).toBeDefined();
  });

  it("per-event isReadonly hides Edit / Delete for that event only", async () => {
    const el = await create();
    await fireEvent.click(q(el, '[data-event-id="2"]'));
    await settle();
    expect(button(popup(el), "Edit")).toBeUndefined();
  });
});

describe("render hooks (SC-7, SC-8, SC-17)", () => {
  it("cellPopup and eventPopup hooks replace the popup content with working contexts", async () => {
    const el = await create(`date="2026-03-11"`, (e) => {
      e.cellPopup = (ctx: { start: Date; save: (t: string) => void }, c: HTMLElement) => {
        const b = document.createElement("button");
        b.className = "custom-save";
        b.textContent = `Book ${ctx.start.getHours()}:00`;
        b.onclick = () => ctx.save("Booked");
        c.append(b);
      };
      e.eventPopup = (ctx: { event: CalendarEvent; edit: () => void }, c: HTMLElement) => {
        c.innerHTML = `<p class="custom-event">${ctx.event.title}!</p><button class="custom-edit">edit</button>`;
        c.querySelector<HTMLButtonElement>(".custom-edit")!.onclick = ctx.edit;
      };
    });
    const onCreate = listen(el, "createrequest");
    await fireEvent.click(q(el, '[data-slot="2026-03-12T15:00"]'));
    await settle();
    expect(q(el, ".custom-save")).toHaveTextContent("Book 15:00");
    await fireEvent.click(q(el, ".custom-save"));
    expect(onCreate.mock.calls[0][0].detail.event.title).toBe("Booked");
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    expect(q(el, ".custom-event")).toHaveTextContent("Standup!");
    await fireEvent.click(q(el, ".custom-edit"));
    await settle();
    expect(dialog(el, "ec-editor").open).toBe(true);
  });

  it("editorExtras adds consumer fields that can update the draft; editor replaces everything", async () => {
    const el = await create(`date="2026-03-11"`, (e) => {
      e.editorExtras = (ctx: { event: CalendarEvent; update: (p: Partial<CalendarEvent>) => void }, c: HTMLElement) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "attach";
        b.textContent = "Attach";
        b.onclick = () => ctx.update({ data: { files: ["a.png"] } });
        c.append(b);
      };
    });
    const onUpdate = listen(el, "updaterequest");
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    await fireEvent.click(button(popup(el), "Edit"));
    await settle();
    await fireEvent.click(q(el, ".attach"));
    await settle();
    await fireEvent.click(button(dialog(el, "ec-editor"), "Save"));
    expect(onUpdate.mock.calls[0][0].detail.event.data).toEqual({ files: ["a.png"] });

    el.editor = (ctx: { event: CalendarEvent; save: (e: CalendarEvent) => void }, c: HTMLElement) => {
      c.innerHTML = `<button class="custom-save-editor">save ${ctx.event.title}</button>`;
      c.querySelector<HTMLButtonElement>("button")!.onclick = () => ctx.save({ ...ctx.event, title: "From hook" });
    };
    await fireEvent.click(q(el, '[data-event-id="1"]'));
    await settle();
    await fireEvent.click(button(popup(el), "Edit"));
    await settle();
    expect(q(el, 'dialog.ec-editor input[name="title"]')).toBeNull();
    await fireEvent.click(q(el, ".custom-save-editor"));
    expect(onUpdate.mock.calls[1][0].detail.event.title).toBe("From hook");
  });

  it.each(["month", "week", "day", "workWeek", "agenda"])(
    "event, cell and dateHeader hooks + eventRendered in %s",
    async (view) => {
      const rendered: Array<[string | number, string]> = [];
      const el = await create(`date="2026-03-11" view="${view}"`, (e) => {
        e.event = (ctx: { event: CalendarEvent; view: string }, c: HTMLElement) => {
          c.innerHTML = `<b class="hooked-event">${ctx.event.title}@${ctx.view}</b>`;
        };
        e.cell = (ctx: { start: Date }, c: HTMLElement) => {
          c.innerHTML = `<i class="hooked-cell">${ctx.start.getDate()}</i>`;
        };
        e.dateHeader = (ctx: { date: Date }, c: HTMLElement) => {
          c.innerHTML = `<span class="hooked-header">${ctx.date.getDate()}</span>`;
        };
        e.eventRendered = (event: CalendarEvent, node: HTMLElement) => {
          node.classList.add("vip");
          rendered.push([event.id, node.tagName]);
        };
      });
      expect(q(el, '[data-event-id="1"] .hooked-event')).toHaveTextContent(`Standup@${view}`);
      expect(q(el, '[data-event-id="1"]')).toHaveClass("vip");
      expect(rendered.length).toBeGreaterThan(0);
      expect(el.querySelectorAll(".hooked-header").length).toBeGreaterThan(0);
      if (view !== "agenda") expect(el.querySelectorAll(".hooked-cell").length).toBeGreaterThan(0);
    },
  );
});

describe("tooltip (SC-18)", () => {
  it("shows on hover and keyboard focus when show-tooltip is set, without taking focus", async () => {
    const el = await create(`date="2026-03-11" show-tooltip`);
    const chip = q<HTMLButtonElement>(el, '[data-event-id="1"]');
    await fireEvent.pointerOver(chip);
    await settle();
    const tip = q(el, ".ec-tooltip");
    expect(tip).toHaveAttribute("role", "tooltip");
    expect(tip).toHaveTextContent("Standup");
    expect(tip).toHaveTextContent("Room 1");
    await fireEvent.pointerOut(chip, { relatedTarget: document.body });
    await settle();
    expect(q(el, ".ec-tooltip")).toBeNull();
    chip.focus();
    await settle();
    expect(q(el, ".ec-tooltip")).not.toBeNull();
    expect(document.activeElement).toBe(chip);
  });

  it("is off by default and uses the tooltip hook when given", async () => {
    const el = await create();
    await fireEvent.pointerOver(q(el, '[data-event-id="1"]'));
    await settle();
    expect(q(el, ".ec-tooltip")).toBeNull();
    el.showTooltip = true;
    el.tooltip = (ctx: { event: CalendarEvent }, c: HTMLElement) => (c.textContent = `Tip: ${ctx.event.title}`);
    await settle();
    await fireEvent.pointerOver(q(el, '[data-event-id="1"]'));
    await settle();
    expect(q(el, ".ec-tooltip")).toHaveTextContent("Tip: Standup");
  });
});
