<script lang="ts">
  import { api, type ConceptSummary, type QueueMessage } from "../lib/api";
  import { app, hrefOf, liveAgents, refreshCurrent, toast } from "../lib/state.svelte";
  import { kindOf, parsePayload } from "../lib/words";
  import AgentCard from "./AgentCard.svelte";
  import AttachBox from "./AttachBox.svelte";
  import Icon from "./Icon.svelte";

  let open = $state<QueueMessage[]>([]);
  let dead = $state<QueueMessage[]>([]);
  let titles = $state(new Map<string, string>());

  async function load() {
    const [o, d, concepts] = await Promise.all([
      api<QueueMessage[]>("/api/messages"), api<QueueMessage[]>("/api/messages?state=dead"), api<ConceptSummary[]>("/api/concepts").catch(() => []),
    ]);
    open = o; dead = d; titles = new Map(concepts.map(c => [c.id, c.title]));
  }
  // Reload whenever the store's data changes (work finished, cancelled, new requests) or agents change.
  $effect(() => { void app.version; void app.agents; load(); });

  const live = $derived(liveAgents());
  const working = $derived(open.filter(m => m.state === "leased"));
  const groups = $derived(Object.entries(Object.groupBy(open.filter(m => m.state !== "leased"), m => m.queue)) as [string, QueueMessage[]][]);

  async function cancel(ids: number[], btn: HTMLButtonElement) {
    btn.disabled = true;
    const results = await Promise.allSettled(ids.map(id => api(`/api/messages/${id}`, { method: "DELETE" })));
    const failed = results.filter(r => r.status === "rejected").length;
    toast(failed ? `Cancelled ${ids.length - failed} of ${ids.length}; the rest had already finished.` : ids.length > 1 ? `Cancelled ${ids.length} requests.` : "Request cancelled.");
    await refreshCurrent();
  }
</script>

{#snippet item(m: QueueMessage, cls: "working" | "waiting" | "failed")}
  {@const p = parsePayload(m)}
  {@const k = kindOf(m.queue)}
  <li class="q-item {cls}">
    <span class="q-icon" title={k.label}><Icon name={k.icon} /></span>
    <div class="q-main">
      {#if p.conceptId}<a class="wl q-title" data-id={p.conceptId} href={hrefOf(p.conceptId, "concept")}>{titles.get(p.conceptId) || p.conceptId}</a>{:else}<span class="q-title">{k.label}</span>{/if}
      <div class="q-sub">{[p.text ? `“${p.text}”` : k.label, m.state === "leased" ? `${m.receivedBy || "an agent"} is working on it` : "", m.attempts > 1 ? `try ${m.attempts}` : "", cls === "failed" && m.lastError ? m.lastError : ""].filter(Boolean).join(" · ")}</div>
    </div>
    {#if cls === "working"}<span class="spinner"></span>{/if}
    {#if cls !== "failed"}
      <button class="icon-btn" title="Cancel{m.state === 'leased' ? '; the agent working on it loses it' : ''}" aria-label="Cancel" onclick={e => cancel([m.id], e.currentTarget)}><Icon name="close" /></button>
    {/if}
  </li>
{/snippet}

{#snippet list(items: QueueMessage[], cls: "working" | "waiting" | "failed", limit: number)}
  <ul class="queue">{#each items.slice(0, limit) as m (m.id)}{@render item(m, cls)}{/each}</ul>
  {#if items.length > limit}
    <details class="q-more"><summary>Show {items.length - limit} more</summary><ul class="queue">{#each items.slice(limit) as m (m.id)}{@render item(m, cls)}{/each}</ul></details>
  {/if}
{/snippet}

<div id="agents" class="side-panel" role="dialog" aria-label="Agents">
  <div class="row" style="justify-content:space-between"><h2>Agents</h2><button class="btn" onclick={() => (app.panel = null)}>Close</button></div>
  <h3>Connection</h3>
  {#each live as a (a.session)}
    <AgentCard {a} {titles} />
  {:else}
    <div class="connect warn"><b>No agent is connected.</b> Research, questions and quizzes wait until one is.</div>
    <h3>Attach your agent</h3>
    <AttachBox />
  {/each}
  {#if !app.session?.store?.sources.length}
    <div class="banner warn">No sources of truth yet, so agents cannot cite evidence. <a href="#settings" onclick={e => { e.preventDefault(); app.panel = "settings"; }}>Add one in store settings</a>.</div>
  {/if}

  <div class="row" style="justify-content:space-between">
    <h3>Work queue</h3>
    {#if open.length > 1}<button class="btn small" onclick={e => cancel(open.map(m => m.id), e.currentTarget)}>Cancel all ({open.length})</button>{/if}
  </div>
  {#if !open.length}<p class="q-empty">Nothing queued. Requests you make on concept pages appear here.</p>{/if}
  {#if working.length}
    <div class="q-group"><span>In progress · {working.length}</span></div>
    {@render list(working, "working", Infinity)}
  {/if}
  {#each groups as [queue, items] (queue)}
    <div class="q-group">
      <span><Icon name={kindOf(queue).icon} /> {kindOf(queue).plural} waiting · {items.length}</span>
      {#if items.length > 1}<button class="btn small" onclick={e => cancel(items.map(m => m.id), e.currentTarget)}>Cancel these</button>{/if}
    </div>
    {@render list(items, "waiting", 5)}
  {/each}
  {#if dead.length}
    <div class="q-group failed"><span>Failed · {dead.length}</span></div>
    {@render list(dead, "failed", 5)}
  {/if}
</div>
