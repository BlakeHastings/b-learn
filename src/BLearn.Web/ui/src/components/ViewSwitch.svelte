<script lang="ts">
  import { app, navigate, type View } from "../lib/state.svelte";

  // The views of the concept in focus: its note, or its neighborhood as a graph.
  let { active }: { active: View } = $props();
  const views: [View, string][] = [["concept", "Note"], ["graph", "Graph"]];
</script>

<div class="seg" role="group" aria-label="View">
  {#each views as [v, label] (v)}
    <button class:on={v === active} aria-pressed={v === active} onclick={() => app.current && navigate(app.current.concept.id, v)}>{label}</button>
  {/each}
</div>
