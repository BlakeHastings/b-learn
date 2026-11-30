<script lang="ts">
  import { app } from "../lib/state.svelte";
  import { conceptActions, toggleMenu } from "../lib/menus";

  let { id }: { id: string } = $props();
  let btn = $state<HTMLButtonElement>();
</script>

<button class="kebab" bind:this={btn} aria-label="Actions" aria-haspopup="menu" aria-expanded={!!btn && app.menu?.owner === btn} title="Actions"
  onclick={e => { e.preventDefault(); toggleMenu(btn!, () => conceptActions(id)); }}>⋯</button>
