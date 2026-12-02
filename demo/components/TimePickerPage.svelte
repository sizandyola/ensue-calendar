<script lang="ts">
  /** <ensue-time-picker> examples (TASKS 5.6). */
  let { theme }: { theme: "light" | "dark" | "auto" } = $props();
  let picked: Date | null = $state(null);
  let validity = $state("{}");
  const nine = new Date(2000, 0, 1, 9, 0);
  const five = new Date(2000, 0, 1, 17, 0);
</script>

<div class="examples">
  <section>
    <h3>Basic (30-minute steps)</h3>
    <ensue-time-picker
      data-testid="tp-basic"
      {theme}
      label="Start time"
      onchange={(e: CustomEvent<{ value: Date | null }>) => (picked = e.detail.value)}
    ></ensue-time-picker>
    <p>Value: <code data-testid="tp-basic-value">{picked ? picked.toLocaleTimeString() : "none"}</code></p>
  </section>
  <section>
    <h3>24-hour, 15-minute steps, business hours</h3>
    <ensue-time-picker {theme} label="Meeting time" format="HH:mm" step="15" min={nine} max={five} show-clear
    ></ensue-time-picker>
  </section>
  <section>
    <h3>Typing</h3>
    <ensue-time-picker
      data-testid="tp-typing"
      {theme}
      label="Typed time"
      allow-typing
      required
      onvaliditychange={(e: CustomEvent) => (validity = JSON.stringify(e.detail))}
    ></ensue-time-picker>
    <p>Validity: <code data-testid="tp-typing-validity">{validity}</code></p>
  </section>
</div>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 24px;
  }
  section h3 {
    margin: 0 0 8px;
    font-size: 14px;
  }
</style>
