<script lang="ts">
  import ConnectPrompt from "./ConnectPrompt.svelte";

  // A requested visual holds its place until the agent puts it.
  let { text }: { text: string } = $props();
</script>

<figure class="visual pending">
  <div class="vis-skel"><span class="spinner"></span><span>Drawing a visual of “{text.slice(0, 80)}{text.length > 80 ? "…" : ""}”</span></div>
  <ConnectPrompt context="the visual" />
</figure>
