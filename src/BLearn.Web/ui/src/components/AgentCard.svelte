<script lang="ts">
  import type { AgentView } from "../lib/api";
  import { ago, harnessOf, kindOf } from "../lib/words";
  import HarnessLogo from "./HarnessLogo.svelte";
  import Icon from "./Icon.svelte";

  // One agent: who it is, the tool it runs in, what it takes, what it is doing.
  let { a, titles }: { a: AgentView; titles: Map<string, string> } = $props();
  const working = $derived(a.state === "working");
  const takes = $derived(a.queues.length ? a.queues.map(q => kindOf(q).plural).join(", ") : "All kinds");
  const harness = $derived.by(() => { const hx = harnessOf(a.harness); return a.harness ? [hx.name, hx.detail].filter(Boolean).join(" ") : "Unknown tool"; });
</script>

<div class="agent-card" class:working class:ready={!working}>
  <HarnessLogo harness={a.harness} large />
  <div class="agent-main">
    <div class="agent-head"><b>{a.session}</b><span class="agent-state"><i></i>{working ? "Working" : "Ready"}</span></div>
    <div class="agent-doing">
      {#if working && a.work}
        <Icon name={kindOf(a.work.queue).icon} /><span>{kindOf(a.work.queue).label}{a.work.conceptId ? ` · ${titles.get(a.work.conceptId) || a.work.conceptId}` : ""}{a.activity ? ` · ${a.activity}` : ""}</span>
      {:else}
        <span>Listening for work</span>
      {/if}
    </div>
    <div class="agent-attrs">
      <span title="The tool this agent runs in"><Icon name="terminal" />{harness}</span>
      <span title="Kinds of work it takes"><Icon name="inbox" />{takes}</span>
      <span title="Requests it has finished"><Icon name="known" />{a.completed || 0} done</span>
      <span title="Last heard from"><Icon name="clock" />{ago(a.lastSeen)}</span>
    </div>
  </div>
</div>
