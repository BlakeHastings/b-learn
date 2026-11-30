<script lang="ts">
  import { workLine, type Work } from "../lib/words";

  // Open agent work as a badge of overlapping spinners under the action menu; hovering lists what each one is.
  let { work }: { work: Work[] } = $props();
  const shown = $derived(Math.min(work.length, 3));
</script>

{#if work.length}
  <!-- Focusable so keyboard users can open the list, as hovering does. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="work-badge" tabindex="0" role="status" aria-label="{work.length} request{work.length > 1 ? 's' : ''} in progress">
    {#each { length: shown } as _, i (i)}<span class="spinner"></span>{/each}
    {#if work.length > shown}<span class="more">+{work.length - shown}</span>{/if}
    <div class="work-list">
      {#each work as w (w.id)}<div class="work"><span class="spinner"></span>{workLine(w)}</div>{/each}
    </div>
  </div>
{/if}
