<script lang="ts">
  import type { QueueMessage } from "../lib/api";
  import { titleOf } from "../lib/state.svelte";
  import { kindOf, parsePayload } from "../lib/words";
  import Icon from "./Icon.svelte";

  let { open, titles }: { open: QueueMessage[]; titles: Map<string, string> } = $props();

  const working = $derived(open.filter(m => m.state === "leased"));
  const groups = $derived(Object.entries(Object.groupBy(open.filter(m => m.state !== "leased"), m => m.queue)) as [string, QueueMessage[]][]);
  const what = (m: QueueMessage) => { const p = parsePayload(m); return p.conceptId ? titles.get(p.conceptId) || titleOf(p.conceptId) : kindOf(m.queue).label; };
</script>

{#snippet line(m: QueueMessage)}
  {@const p = parsePayload(m)}
  <li class="peek-item" class:working={m.state === "leased"}>
    <Icon name={kindOf(m.queue).icon} /><span>{what(m)}{#if p.text}{" "}<small>“{p.text}”</small>{/if}</span>
    {#if m.state === "leased"}<span class="spinner"></span>{/if}
  </li>
{/snippet}

{#if !open.length}
  <p class="q-empty">Nothing queued.</p>
{:else}
  {#if working.length}
    <div class="q-group"><span>In progress · {working.length}</span></div>
    <ul class="peek">{#each working as m (m.id)}{@render line(m)}{/each}</ul>
  {/if}
  {#each groups as [queue, items] (queue)}
    <div class="q-group"><span><Icon name={kindOf(queue).icon} /> {kindOf(queue).plural} waiting · {items.length}</span></div>
    <ul class="peek">{#each items.slice(0, 3) as m (m.id)}{@render line(m)}{/each}</ul>
    {#if items.length > 3}<div class="peek-more">+{items.length - 3} more</div>{/if}
  {/each}
{/if}
