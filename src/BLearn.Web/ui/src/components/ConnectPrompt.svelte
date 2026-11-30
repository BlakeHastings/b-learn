<script lang="ts">
  import { app } from "../lib/state.svelte";
  import AttachBox from "./AttachBox.svelte";

  // Shown wherever the learner would wait on nobody: what to paste to attach an agent.
  let { context }: { context: string } = $props();
</script>

{#if !app.agents.connected}
  <div class="connect warn">
    <b>No agent is connected</b>, so {context} will wait until one is.
    Paste this into your agent (Claude Code, Codex, Cursor...):<AttachBox />
  </div>
{/if}
