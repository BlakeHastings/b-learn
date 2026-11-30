<script lang="ts">
  import { app, hrefOf } from "../lib/state.svelte";
  import { storeMenu, toggleMenu } from "../lib/menus";
  import Icon from "./Icon.svelte";
  import Search from "./Search.svelte";
  import AgentPill from "./AgentPill.svelte";

  let storeBtn = $state<HTMLButtonElement>();
  const store = $derived(app.session!.store!);
  const depth = $derived(app.trail.reduce((d, s) => d + (s.via === "down" ? 1 : s.via === "up" ? -1 : 0), 0));
  const stepMark = (via: string | null) => (via === "down" ? "↓" : via === "up" ? "↑" : via === "lateral" ? "↔" : "·");
</script>

<header>
  <div class="top">
    <span class="brand">b-learn</span>
    <button class="store-btn" bind:this={storeBtn} aria-haspopup="menu" aria-expanded={!!storeBtn && app.menu?.owner === storeBtn}
      title="Store settings and other stores" onclick={() => toggleMenu(storeBtn!, storeMenu, true)}>
      <span>{store.name}</span><Icon name="caret" />
    </button>
    {#if store.private}<span class="pill private">private</span>{/if}
    <div class="tabs"><Search /></div>
    <AgentPill />
  </div>
  <nav class="trail" aria-label="Trail">
    {#each app.trail as s, i (i + s.id)}
      {#if i > 0}<span class="step">{stepMark(s.via)}</span>{/if}
      <button class:here={i === app.trail.length - 1} onclick={() => (location.hash = hrefOf(s.id))}>{s.title}</button>
    {/each}
    <span class="depth">depth {depth}</span>
  </nav>
</header>
