<script lang="ts">
  import { harnessOf } from "../lib/words";

  let { harness, large = false }: { harness: string | null; large?: boolean } = $props();
  const x = $derived(harnessOf(harness));
</script>

{#if x.logo}
  <img class="hx-logo" class:lg={large} src={x.logo} alt={x.name} />
{:else}
  <span class="hx-logo" class:lg={large} style:--hx={x.color} title={x.name}>{x.mono}</span>
{/if}
