<script lang="ts">
  import { app } from "../lib/state.svelte";
  import { placeNear } from "../lib/position";
  import type { IconName } from "../lib/icons";
  import Icon from "./Icon.svelte";
  import StoreCard from "./StoreCard.svelte";

  let el = $state<HTMLDivElement>();

  $effect(() => {
    const m = app.menu;
    if (m && el) placeNear(el, m.rect, m.alignLeft ? "left" : "right", 4);
  });

  // Any click outside the menu and its button closes it.
  function onDocClick(e: MouseEvent) {
    const m = app.menu;
    if (!m) return;
    const t = e.target as Node;
    if (el?.contains(t) || m.owner.contains(t)) return;
    app.menu = null;
  }
</script>

<svelte:document onclick={onDocClick} />
<svelte:window onscroll={() => (app.menu = null)} />

{#if app.menu}
  <div class="menu" role="menu" bind:this={el}>
    {#each app.menu.items as a, i (i)}
      {#if a.card}
        <StoreCard />
      {:else}
        {#if a.separator}<hr />{/if}
        <button role="menuitem" disabled={a.disabled} title={a.title}
          onclick={() => { const run = a.run; app.menu = null; run?.(); }}>
          <Icon name={a.icon as IconName} /><span>{a.label}{#if a.sub}<small>{a.sub}</small>{/if}</span>
        </button>
      {/if}
    {/each}
  </div>
{/if}
