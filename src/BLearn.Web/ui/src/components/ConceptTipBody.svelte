<script lang="ts">
  import { getConcept, getRelation, hrefOf } from "../lib/state.svelte";
  import { dropTip, type Tip } from "../lib/tips.svelte";
  import type { ConceptPayload, Relation } from "../lib/api";
  import { ARROW, STATUS } from "../lib/words";

  let { tip, onhead }: { tip: Tip; onhead: (h: { title: string; href: null; external: boolean; canExpand: boolean }) => void } = $props();
  let d = $state<ConceptPayload | null>(null);
  let rel = $state<Relation | null>(null);

  $effect(() => {
    const id = tip.id, from = tip.from;
    Promise.all([getConcept(id), from && from !== id ? getRelation(from, id) : Promise.resolve(null)])
      .then(([data, r]) => { d = data; rel = r; onhead({ title: data.concept.title, href: null, external: false, canExpand: true }); })
      .catch(() => dropTip(tip));   // the concept is gone
  });

  const dirOf = (n: string) => d?.concept.neighbors.find(x => x.id === n)?.direction;

  // Links in the preview take the colour of their relationship to this concept, as on its own page.
  function colour(node: HTMLElement) {
    const run = () => node.querySelectorAll<HTMLElement>("a.wl[data-id]").forEach(a => { const dir = dirOf(a.dataset.id!); if (dir) a.classList.add(dir); });
    run();
    const mo = new MutationObserver(run);
    mo.observe(node, { childList: true, subtree: true });
    return { destroy: () => mo.disconnect() };
  }
</script>

{#if !d}
  <div class="shimmer"></div><div class="shimmer" style="width:70%"></div>
{:else if !tip.expanded}
  {@const c = d.concept}
  <div use:colour>
    <div>{#if rel}<span class="badge {rel.direction}">{ARROW[rel.direction]}</span>{/if} {#if STATUS[c.status]}<span class="status {c.status}" title={STATUS[c.status][1]}>{STATUS[c.status][0]}</span>{/if}</div>
    {#if rel}<div class="meta">{rel.label} (from {tip.from}){rel.legacy ? " · unverified edge" : ""}</div>{/if}
    <div class="tg">{c.gloss}</div>
    {#if d.summaryHtml}<div class="ts">{@html d.summaryHtml}</div>{:else}<div class="meta">Not researched yet.</div>{/if}
    <div class="hint">Hover links to go further · click to dive in · drag the bar to keep it open</div>
  </div>
{:else}
  {@const c = d.concept}
  <div use:colour>
    <div class="tg">{#if d.glossHtml}{@html d.glossHtml}{:else}{c.gloss}{/if}</div>
    {#if d.summaryHtml}<h4>Summary</h4>{@html d.summaryHtml}{:else}<div class="meta">Not researched yet.</div>{/if}
    {#if d.explanationHtml}<h4>Explanation</h4>{@html d.explanationHtml}{/if}
    {#if d.facts.length}
      <h4>Facts ({d.facts.length})</h4>
      <ul class="tip-facts">{#each d.facts as f (f.index)}<li>{@html f.html}</li>{/each}</ul>
    {/if}
    <p><a class="wl" data-id={tip.id} href={hrefOf(tip.id)}>Open {c.title}</a></p>
  </div>
{/if}
