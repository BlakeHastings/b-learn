<script lang="ts">
  import { api, enc, type ConceptSummary } from "../lib/api";
  import { hrefOf } from "../lib/state.svelte";

  let q = $state("");
  let items = $state<ConceptSummary[] | null>(null);
  let box = $state<{ left: number; top: number } | null>(null);
  let input = $state<HTMLInputElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function onInput() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const text = q.trim();
      if (!text) { items = null; return; }
      items = await api<ConceptSummary[]>(`/api/concepts?search=${enc(text)}`).catch(() => []);
      const r = input!.getBoundingClientRect();
      box = { left: r.left, top: r.bottom + 4 };   // fixed: the header is sticky, so page offsets would drift
    }, 200);
  }

  function onDocClick(e: MouseEvent) {
    if (!(e.target as Element).closest?.(".results, #search")) items = null;
  }
</script>

<svelte:document onclick={onDocClick} />

<input id="search" placeholder="Search concepts" autocomplete="off" aria-label="Search concepts" bind:this={input} bind:value={q} oninput={onInput} />
{#if items && box}
  <div class="results" role="listbox" style:position="fixed" style:left="{box.left}px" style:top="{box.top}px">
    {#each items as i (i.id)}
      <a href={hrefOf(i.id, "concept")} onclick={() => { items = null; q = ""; }}>{i.title} <span style="color:var(--muted);font-size:12px">{i.status}</span></a>
    {:else}
      <span class="none" style="display:block;padding:6px 12px;font-size:14px;color:var(--muted)">No matches</span>
    {/each}
  </div>
{/if}
