<script lang="ts">
  /**
   * Parity check (TASKS 6.23, PRD §5.4.1): the scout-web Schedule page rebuilt on <ensue-scheduler> — Month by
   * default, custom quick-info (image thumbnail), editor with attachments, 30-minute MM/dd/yyyy hh:mm a pickers, CRUD.
   */
  import { apply, seed, toEvent, type Occasion } from "./mock-service";
  import type { EventPopupContext, EditorExtrasContext } from "../../src/types";
  import type { CalendarEvent } from "../../src/lib/scheduler";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();
  let occasions: Occasion[] = $state(seed());

  // Quick-info template with an image thumbnail (scout-web shows the occasion photo).
  function eventPopup(ctx: EventPopupContext, container: HTMLElement) {
    const o = ctx.event.data as Occasion | undefined;
    container.innerHTML = `
      <div class="scout-popup">
        ${o?.image ? `<img alt="" width="64" height="64" src="${o.image}">` : ""}
        <div><strong></strong><p class="when"></p><p class="where"></p></div>
      </div>
      <div class="ec-popup-footer">
        ${ctx.readonly ? "" : '<button type="button" class="ec-button" data-act="edit">Edit</button><button type="button" class="ec-button" data-act="delete">Delete</button>'}
        <button type="button" class="ec-button" data-act="close">Close</button>
      </div>`;
    container.querySelector("strong")!.textContent = ctx.event.title;
    container.querySelector(".when")!.textContent = ctx.timeText;
    container.querySelector(".where")!.textContent = ctx.event.location ?? "";
    container.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) => {
      b.onclick = () => ({ edit: ctx.edit, delete: ctx.delete, close: ctx.close })[b.dataset.act as "edit"]();
    });
  }

  // Attachments in the editor (scout-web uses a file-upload component here).
  function editorExtras(ctx: EditorExtrasContext, container: HTMLElement) {
    const files = ((ctx.event.data as Occasion | undefined)?.files ?? []).join(", ") || "none";
    container.innerHTML = `<label class="scout-files">Attachments <input type="file" multiple></label><p class="scout-file-list">Files: ${files}</p>`;
    container.querySelector("input")!.onchange = (e) => {
      const names = [...((e.target as HTMLInputElement).files ?? [])].map((f) => f.name);
      ctx.update({ data: { ...(ctx.event.data as object), files: names } as never });
    };
  }

  const parity = [
    "Day / Week / Work Week / Month / Agenda views",
    "Date navigator, Today, view switcher",
    "dataSource + field mapping (events + eventMapper)",
    "Quick info popups, editor window, delete confirmation, templates",
    "CRUD requests (create / update / delete)",
    "Drag & drop, resize, range select",
    "Read-only, work days, week numbers, categories",
    "Start/end hour, work hours, weekends, time scale",
    "Event / cell / date-header templates, eventRendered",
    "Tooltips",
    "Current-time line, scroll to work hours, +N more",
    "Min/max dates, read-only events, blocked ranges",
  ];
</script>

<ensue-scheduler
  data-testid="scout-scheduler"
  {theme}
  height="680px"
  default-view="month"
  date-time-format="MM/dd/yyyy hh:mm a"
  time-scale={'{"interval":60,"slotCount":2}'}
  events={occasions}
  eventMapper={toEvent}
  {eventPopup}
  {editorExtras}
  show-tooltip
  oncreaterequest={(e: CustomEvent<{ event: CalendarEvent<Occasion> }>) =>
    (occasions = apply(occasions, "create", e.detail.event))}
  onupdaterequest={(e: CustomEvent<{ event: CalendarEvent<Occasion> }>) =>
    (occasions = apply(occasions, "update", e.detail.event))}
  ondeleterequest={(e: CustomEvent<{ event: CalendarEvent<Occasion> }>) =>
    (occasions = apply(occasions, "delete", e.detail.event))}
></ensue-scheduler>

<details class="parity" open>
  <summary>Syncfusion parity (PRD §5.4.1, v1.0 rows) — all shown on this page and the Scheduler page</summary>
  <ul data-testid="parity-list">
    {#each parity as row (row)}<li>✔ {row}</li>{/each}
  </ul>
</details>

<style>
  :global(.scout-popup) {
    display: flex;
    gap: 12px;
    min-width: 260px;
  }
  :global(.scout-popup img) {
    border-radius: 6px;
    object-fit: cover;
  }
  :global(.scout-popup p) {
    margin: 2px 0;
    opacity: 0.8;
  }
  .parity {
    margin-top: 16px;
  }
</style>
