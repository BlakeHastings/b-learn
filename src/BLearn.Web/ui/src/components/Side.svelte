<script lang="ts">
  import type { Direction, NeighborView } from "../lib/api";
  import { app, deepening, hrefOf, request } from "../lib/state.svelte";
  import { DIRECTION_WORD, DIR_ORDER, STATUS } from "../lib/words";
  import ActionMenu from "./ActionMenu.svelte";
  import Icon from "./Icon.svelte";

  const cur = $derived(app.current!);
  const groups = $derived.by(() => {
    const g: Record<Direction, NeighborView[]> = { down: [], lateral: [], up: [] };
    for (const nb of cur.concept.neighbors) g[nb.direction].push(nb);
    return g;
  });
  const titles: Record<Direction, string> = { down: "Deeper ↓", lateral: "Sideways ↔", up: "Up ↑" };
  let asked = $state(new Set<string>());
</script>

{#each DIR_ORDER as d (d)}
  <section aria-label={titles[d]}>
    <h3 class={d}>
      <span>{titles[d]}</span>
      {#if cur.concept.status !== "stub"}
        {#if deepening(cur, d)}
          <span class="sec-more busy" title="Looking for more {DIRECTION_WORD[d]} concepts"><span class="spinner"></span></span>
        {:else}
          <button class="sec-more" title="Look for more {DIRECTION_WORD[d]} concepts" disabled={asked.has(cur.concept.id + d)}
            onclick={async () => { const k = cur.concept.id + d; asked = new Set(asked).add(k); await request("deepen", { direction: d }); asked.delete(k); asked = new Set(asked); }}><Icon name="deepen" /></button>
        {/if}
      {/if}
    </h3>
    {#if groups[d].length}
      <ul>
        {#each groups[d] as nb (nb.id)}
          <li>
            <a class="wl {d}" class:stub={nb.status === "stub"} data-id={nb.id} href={hrefOf(nb.id)}>{nb.title}</a><ActionMenu id={nb.id} />
            <span class="label">{nb.label}{STATUS[nb.status] ? ` · ${STATUS[nb.status][0]}` : ""}{#if nb.legacy}{" · "}<span class="legacy">unverified edge</span>{/if}</span>
          </li>
        {/each}
      </ul>
    {:else}
      <div class="empty">{d === "down" ? "Nothing deeper yet." : "None."}</div>
    {/if}
  </section>
{/each}
