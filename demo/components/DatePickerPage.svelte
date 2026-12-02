<script lang="ts">
  /** <ensue-date-picker> examples (TASKS 3.7). Uses the custom element exactly as an app would. */
  import { addDays, startOfDay, toISODateString } from "../../src/lib";

  let { theme }: { theme: "light" | "dark" | "auto" } = $props();

  const today = startOfDay(new Date());
  let basic: Date | null = $state(null);
  let typingValidity = $state("{}");
  let formResult = $state("—");
  const noWeekends = (d: Date) => d.getDay() % 6 !== 0;
  const iso = (d: Date | null) => (d ? toISODateString(d) : "none");

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    formResult = form.checkValidity() ? `due=${new FormData(form).get("due")}` : "invalid";
  }
</script>

<div class="examples">
  <section>
    <h3>Basic</h3>
    <ensue-date-picker
      data-testid="dp-basic"
      {theme}
      label="Basic date"
      onchange={(e: CustomEvent<{ value: Date | null }>) => (basic = e.detail.value)}
    ></ensue-date-picker>
    <p>Value: <code data-testid="dp-basic-value">{iso(basic)}</code></p>
  </section>

  <section>
    <h3>Constraints, clear, year start view</h3>
    <ensue-date-picker
      {theme}
      label="Constrained date"
      min={addDays(today, -30)}
      max={addDays(today, 30)}
      dateFilter={noWeekends}
      show-clear
      start-view="year"
      value={today}
    ></ensue-date-picker>
    <p>±30 days, weekends disabled.</p>
  </section>

  <section>
    <h3>Typing with validation</h3>
    <ensue-date-picker
      data-testid="dp-typing"
      {theme}
      label="Typed date"
      allow-typing
      format="MM/dd/yyyy"
      required
      onvaliditychange={(e: CustomEvent) => (typingValidity = JSON.stringify(e.detail))}
    ></ensue-date-picker>
    <p>Validity: <code data-testid="dp-typing-validity">{typingValidity}</code></p>
  </section>

  <section>
    <h3>In a native form</h3>
    <form data-testid="dp-form" onsubmit={submit} novalidate>
      <ensue-date-picker {theme} label="Due date" name="due" required></ensue-date-picker>
      <button type="submit" class="ec-button">Submit</button>
    </form>
    <p>Result: <code data-testid="dp-form-result">{formResult}</code></p>
  </section>

  <section>
    <h3>Locale and disabled</h3>
    <ensue-date-picker
      {theme}
      label="Fecha"
      locale="es-ES"
      first-day-of-week="locale"
      format="d 'de' MMMM yyyy"
      value={today}
    ></ensue-date-picker>
    <ensue-date-picker {theme} label="Disabled date" disabled value={today}></ensue-date-picker>
  </section>
</div>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
  }
  section h3 {
    margin: 0 0 8px;
    font-size: 14px;
  }
  form {
    display: flex;
    gap: 8px;
    align-items: center;
  }
</style>
