<script lang="ts">
  import { api, type ConceptSummary, type QueueMessage } from "../lib/api";
  import { app, busyAgents, liveAgents, titleOf } from "../lib/state.svelte";
  import { harnessOf, kindOf } from "../lib/words";
  import HarnessLogo from "./HarnessLogo.svelte";
  import QueuePeek from "./QueuePeek.svelte";

  // The header pill is a compact agent card: the logo of the tool, its name, and what it is doing.
  const live = $derived(liveAgents());
  const busy = $derived(busyAgents());
  const lead = $derived(busy[0] ?? live[0]);
  const doing = $derived(!lead ? "" : lead.state === "working" && lead.work
    ? lead.activity || `${kindOf(lead.work.queue).label}${lead.work.conceptId ? ` · ${titleOf(lead.work.conceptId)}` : ""}`
    : "Listening for work");
  const title = $derived(!live.length ? "Click to attach your agent."
    : `${busy.length ? "Working" : "Listening"}${live.length > 1 ? ` (${live.length} agents)` : ""}. Click for agent details and the work queue.`);

  // Hovering shows the work queue at a glance; clicking opens the full Agents panel.
  let pill = $state<HTMLButtonElement>();
  let peek = $state<{ open: QueueMessage[]; titles: Map<string, string> } | null>(null);
  let overPop = false, showTimer: ReturnType<typeof setTimeout> | undefined, hideTimer: ReturnType<typeof setTimeout> | undefined;
  let titleCache = { at: 0, map: new Map<string, string>() };

  async function show() {
    if (Date.now() - titleCache.at > 60000) {
      const list = await api<ConceptSummary[]>("/api/concepts").catch(() => []);
      titleCache = { at: Date.now(), map: new Map(list.map(c => [c.id, c.title])) };
    }
    const open = await api<QueueMessage[]>("/api/messages").catch(() => []);
    if (!pill?.matches(":hover") && !overPop) return;
    peek = { open, titles: titleCache.map };
  }
  const hide = () => { clearTimeout(showTimer); hideTimer = setTimeout(() => { if (!overPop) peek = null; }, 200); };
</script>

<button class="agent-pill {busy.length ? 'working' : live.length ? 'ready' : 'none'}" bind:this={pill} {title}
  onmouseenter={() => { clearTimeout(hideTimer); showTimer = setTimeout(show, 250); }}
  onmouseleave={hide}
  onclick={() => { clearTimeout(showTimer); peek = null; app.panel = app.panel === "agents" ? null : "agents"; }}>
  {#if !live.length}
    <i></i><span>No agent connected</span>
  {:else}
    <span class="hx-stack">{#each live.slice(0, 3) as l (l.session)}<HarnessLogo harness={l.harness} />{/each}</span>
    <span class="pill-text"><b>{harnessOf(lead!.harness).name}</b><small>{doing}</small></span>
    {#if live.length > 1}<span class="pill-more">+{live.length - 1}</span>{/if}
  {/if}
</button>

{#if peek && pill}
  {@const r = pill.getBoundingClientRect()}
  <div class="queue-pop" role="tooltip" style:top="{r.bottom + 6}px" style:right="{Math.max(8, innerWidth - r.right)}px"
    onmouseenter={() => { overPop = true; clearTimeout(hideTimer); }}
    onmouseleave={() => { overPop = false; hide(); }}>
    <div class="peek-head"><b>Work queue</b><span>{peek.open.length} open</span></div>
    <QueuePeek open={peek.open} titles={peek.titles} />
    <div class="hint">Click the pill for the full queue and to cancel requests.</div>
  </div>
{/if}
