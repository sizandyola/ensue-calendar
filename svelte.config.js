import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess(),
  compilerOptions: {
    // Runes mode everywhere ($props, $state, $derived) — PRD §8.6
    runes: true,
  },
};
