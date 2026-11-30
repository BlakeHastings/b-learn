<script lang="ts">
  import type { CheckView } from "../lib/api";
  import { compose } from "../lib/state.svelte";
  import { placeNear } from "../lib/position";
  import Icon from "./Icon.svelte";

  // Explains a flagged passage: what the checker found, who checked, and a way to ask about it.
  let { check, index, rect, onclose }: { check: CheckView; index: number; rect: DOMRect; onclose: () => void } = $props();
  const f = $derived(check.teachingFlags[index]);
  let el = $state<HTMLDivElement>();

  $effect(() => { if (el) placeNear(el, rect); });

  function onDocClick(e: MouseEvent) {
    if (!(e.target as Element).closest?.(".flag-pop, mark.flagged")) onclose();
  }
</script>

<svelte:document onclick={onDocClick} />
<svelte:window onscroll={onclose} onhashchange={onclose} onkeydown={e => e.key === "Escape" && onclose()} />

<div class="flag-pop" role="dialog" aria-label="Not backed by the facts" bind:this={el}>
  <div class="fp-head">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5 15 14H1L8 1.5zm-.8 4.5v4h1.6V6H7.2zm0 5.2v1.6h1.6v-1.6H7.2z" /></svg>
    <span>Not backed by the facts</span>
    <button class="icon-btn" title="Close" onclick={onclose}><Icon name="close" /></button>
  </div>
  <q>{f.excerpt}</q>
  <p class="fp-note">{f.note}</p>
  <div class="meta">An independent check by {check.session} on {new Date(check.at).toLocaleDateString()} found no fact that supports this passage. Treat it as a lead until it is backed.</div>
  <div class="row"><button class="btn small primary" onclick={() => { const quote = f.excerpt; onclose(); compose({ quote }); }}>Ask about this</button></div>
</div>
