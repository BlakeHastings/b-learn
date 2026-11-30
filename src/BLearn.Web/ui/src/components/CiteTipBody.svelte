<script lang="ts">
  import { api, enc, type EvidenceView, type Snapshot } from "../lib/api";
  import { app, getConcept } from "../lib/state.svelte";
  import { dropTip, type Tip } from "../lib/tips.svelte";

  // A citation: the quote, where it came from and who captured it. Its full page is the source text blearn captured.
  let { tip, onhead }: { tip: Tip; onhead: (h: { title: string; href: string | null; external: boolean; canExpand: boolean }) => void } = $props();
  let e = $state<EvidenceView | null>(null);
  let snap = $state<Snapshot | null>(null);
  let snapError = $state(false);
  let body = $state<HTMLElement>();

  const isUrl = (s: string) => /^https?:/.test(s);

  $effect(() => {
    const id = tip.id, fact = tip.fact!, ev = tip.ev!;
    (app.current?.concept.id === id ? Promise.resolve(app.current) : getConcept(id)).then(d => {
      const found = d.facts.find(x => x.index === fact)?.evidence[ev];
      if (!found) { dropTip(tip); return; }
      e = found;
      onhead({ title: found.id, href: isUrl(found.locator) ? found.locator : null, external: true, canExpand: !!found.snapshotHash });
    }).catch(() => dropTip(tip));
  });

  $effect(() => {
    if (!tip.expanded || !e?.snapshotHash || snap) return;
    api<Snapshot>(`/api/snapshots/${enc(e.snapshotHash)}`).then(s => (snap = s), () => (snapError = true));
  });

  const parts = $derived.by(() => {
    if (!snap || !e) return null;
    const text = snap.content, at = text.toLowerCase().indexOf(e.quote.toLowerCase());
    return at < 0 ? { before: text, mark: "", after: "" } : { before: text.slice(0, at), mark: text.slice(at, at + e.quote.length), after: text.slice(at + e.quote.length) };
  });

  // Scroll the captured page to the quote.
  $effect(() => {
    if (!parts?.mark || !body) return;
    const mark = body.querySelector("mark") as HTMLElement | null;
    const scroller = body.closest(".tip-body") as HTMLElement | null;
    if (mark && scroller) scroller.scrollTop = mark.offsetTop - scroller.clientHeight / 2;
  });
</script>

{#if !e}
  <div class="shimmer"></div>
{:else if !tip.expanded}
  <div><span class="status {e.stale ? 'unverified' : 'complete'}">{e.stale ? "stale" : e.trust}</span></div>
  <blockquote>“{e.quote}”</blockquote>
  <div class="meta">
    Source: {e.source} ({e.sourceSystem})<br />
    {#if isUrl(e.locator)}<a href={e.locator} target="_blank" rel="noopener">{e.locator}</a>{:else}{e.locator}{/if}<br />
    Captured by {e.capturedBy}{e.reconfirmedBy ? `, reconfirmed by ${e.reconfirmedBy}` : ""} · {new Date(e.retrievedAt).toLocaleDateString()}
    {#if !e.meetsMinTrust}<br /><b>Below this source's required trust level.</b>{/if}
  </div>
{:else if snapError}
  <div class="meta">Could not load the full page.</div>
{:else if !snap || !parts}
  <div class="shimmer"></div><div class="shimmer" style="width:70%"></div>
{:else}
  <div bind:this={body}>
    <div class="meta">{#if isUrl(e.locator)}<a href={e.locator} target="_blank" rel="noopener">{e.locator}</a>{:else}{e.locator}{/if} · captured {new Date(snap.createdAt).toLocaleDateString()}</div>
    <div class="snapshot">{parts.before}{#if parts.mark}<mark>{parts.mark}</mark>{/if}{parts.after}</div>
  </div>
{/if}
