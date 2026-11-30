<script lang="ts">
  import { app } from "../lib/state.svelte";
</script>

{#if app.toast}
  <div id="toast" role="status">{app.toast.text}</div>
{/if}
