<script lang="ts">
  import { mount, tick, unmount } from "svelte";
  import { app, openWork, request, titleOf } from "../lib/state.svelte";
  import ViewSwitch from "./ViewSwitch.svelte";
  import type { NeighborView, TeachingFlagView, VisualView } from "../lib/api";
  import { STATUS, plainText } from "../lib/words";
  import { blockOf, findText, markText } from "../lib/textmatch";
  import { themeVars } from "../lib/visuals";
  import ActionMenu from "./ActionMenu.svelte";
  import WorkBadge from "./WorkBadge.svelte";
  import ConnectPrompt from "./ConnectPrompt.svelte";
  import Facts from "./Facts.svelte";
  import FlagPop from "./FlagPop.svelte";
  import Icon from "./Icon.svelte";
  import VisualFigure from "./VisualFigure.svelte";
  import PendingVisual from "./PendingVisual.svelte";

  let { onrendered }: { onrendered: () => void } = $props();

  const cur = $derived(app.current!);
  const c = $derived(cur.concept);
  const work = $derived(openWork(cur));
  const expanding = $derived(work.some(w => w.payload.kind === "expand"));
  const teaching = $derived(work.some(w => w.payload.kind === "teach" || w.queue === "teach"));
  const pending = $derived(work.filter(w => (w.payload.kind === "visualize" || w.queue === "visualize") && w.payload.text)
    .map(w => w.payload.text!).filter(t => !c.visuals.some(v => v.anchor === t.trim())));
  const flags = $derived(c.check?.teachingFlags ?? []);

  // Theme changes recolour the visuals, so they are part of what the teaching renders from.
  let theme = $state(themeVars());
  $effect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => (theme = themeVars());
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  });

  // What the teaching action placed, and what it could not: those show below the teaching or in the warnings.
  let unplacedFlags = $state<TeachingFlagView[]>([]);
  let tailVisuals = $state<VisualView[]>([]);
  let tailPending = $state<string[]>([]);

  let warnOpen = $state(new Set<string>());
  let factsOpen = $state(new Set<string>());
  let flagPop = $state<{ index: number; rect: DOMRect } | null>(null);

  const warnCount = $derived((c.status === "unverified" ? 1 : 0) + unplacedFlags.length);

  interface TeachingParams {
    key: string; html: string; conceptId: string; neighbors: NeighborView[]; visuals: VisualView[]; pending: string[];
    flags: TeachingFlagView[]; theme: string;
  }

  /**
   * Renders the teaching HTML and decorates it: links coloured by relationship, flagged passages underlined, and each
   * visual placed after the passage it explains. Rebuilding reloads every visual frame, so it only rebuilds when
   * something it shows changed (agent events arrive often while agents work).
   */
  function renderTeaching(node: HTMLElement, params: TeachingParams) {
    let key = "";
    let mounted: Record<string, any>[] = [];
    const skip = "mark.flagged, figure.visual";

    function build(p: TeachingParams) {
      if (p.key === key) return;
      key = p.key;
      mounted.forEach(m => unmount(m));
      mounted = [];
      node.innerHTML = p.html;

      const dir = new Map(p.neighbors.map(n => [n.id, n.direction]));
      node.querySelectorAll<HTMLAnchorElement>("a.wl[data-id]").forEach(a => { const d = dir.get(a.dataset.id!); if (d) a.classList.add(d); });

      const missed: TeachingFlagView[] = [];
      p.flags.forEach((f, i) => {
        const hit = findText(node, plainText(f.excerpt || "", titleOf), skip);
        if (hit) markText(node, hit, i); else missed.push(f);
      });

      const placeAfter = (anchor: string | null) => {
        const hit = anchor ? findText(node, plainText(anchor, titleOf), skip) : null;
        return hit ? blockOf(hit.sn) : null;
      };
      const tailV: VisualView[] = [], tailP: string[] = [];
      for (const v of p.visuals) {
        const block = placeAfter(v.anchor);
        if (block?.parentNode) mounted.push(mount(VisualFigure, { target: block.parentNode as Element, anchor: block.nextSibling ?? undefined, props: { conceptId: p.conceptId, visual: v, theme: p.theme } }));
        else tailV.push(v);
      }
      for (const text of p.pending) {
        const block = placeAfter(text);
        if (block?.parentNode) mounted.push(mount(PendingVisual, { target: block.parentNode as Element, anchor: block.nextSibling ?? undefined, props: { text } }));
        else tailP.push(text);
      }
      unplacedFlags = missed;
      tailVisuals = tailV;
      tailPending = tailP;
      tick().then(onrendered);
    }

    build(params);
    return {
      update: build,
      destroy() { mounted.forEach(m => unmount(m)); },
    };
  }

  const teachingParams = $derived<TeachingParams>({
    key: [c.id, cur.summaryHtml, cur.explanationHtml, theme, c.visuals.map(v => v.id + ":" + v.svg.length).join(","), pending.join(""),
      JSON.stringify(flags), c.neighbors.map(n => n.id + n.direction).join(",")].join(""),
    html: (cur.summaryHtml ? `<h2>Summary</h2>${cur.summaryHtml}` : "") + (cur.explanationHtml ? `<h2>Explanation</h2>${cur.explanationHtml}` : ""),
    conceptId: c.id, neighbors: c.neighbors, visuals: c.visuals, pending, flags, theme,
  });

  $effect(() => { void c.id; void factsOpen; void teaching; tick().then(onrendered); });

  function highlight(e: MouseEvent) {
    const root = e.currentTarget as HTMLElement;
    const m = (e.target as Element).closest?.("mark.flagged") as HTMLElement | null;
    root.querySelectorAll("mark.flagged.hl").forEach(x => x.classList.remove("hl"));
    if (m) root.querySelectorAll(`mark.flagged[data-flag="${m.dataset.flag}"]`).forEach(x => x.classList.add("hl"));
  }
  function openFlag(e: MouseEvent) {
    const m = (e.target as Element).closest?.("mark.flagged") as HTMLElement | null;
    if (!m || (e.target as Element).closest("a")) return;
    e.stopPropagation();
    flagPop = { index: +m.dataset.flag!, rect: m.getBoundingClientRect() };
  }

  function toggleSet(set: Set<string>, id: string, on: boolean) {
    const next = new Set(set);
    if (on) next.add(id); else next.delete(id);
    return next;
  }
</script>

<div class="card-tools">
  <div class="tools-row">
    <ViewSwitch active="concept" />
    <ActionMenu id={c.id} />
  </div>
  <WorkBadge {work} />
</div>

<div class="title-row">
  <h1>{c.title}</h1>
  {#if STATUS[c.status]}<span class="status {c.status}" title={STATUS[c.status][1]}>{STATUS[c.status][0]}</span>{/if}
  {#if warnCount}
    <button class="warn-badge" aria-expanded={warnOpen.has(c.id)} aria-controls="warnPanel"
      title="{warnCount} warning{warnCount > 1 ? 's' : ''}: click for details"
      onclick={() => (warnOpen = toggleSet(warnOpen, c.id, !warnOpen.has(c.id)))}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5 15 14H1L8 1.5zm-.8 4.5v4h1.6V6H7.2zm0 5.2v1.6h1.6v-1.6H7.2z" /></svg>{warnCount}
    </button>
  {/if}
</div>
{#if warnCount && warnOpen.has(c.id)}
  <div class="banner warn warn-panel" id="warnPanel">
    {#if c.status === "unverified"}
      <b>Unverified.</b> This text was imported and is not backed by cited facts. Treat it as a lead, not proof.
      {#if unplacedFlags.length}<hr />{/if}
    {/if}
    {#if unplacedFlags.length}
      <b>The checker found {unplacedFlags.length} passage{unplacedFlags.length > 1 ? "s" : ""} not supported by the facts:</b>
      <ul class="flags">{#each unplacedFlags as f, i (i)}<li><q>{f.excerpt}</q>: {f.note}</li>{/each}</ul>
    {/if}
  </div>
{/if}
<p class="gloss">{#if cur.glossHtml}{@html cur.glossHtml}{:else}{c.gloss}{/if}</p>

{#if c.status === "stub"}
  <div class="banner info">Not researched yet. {expanding ? "Research has been requested; it appears here when an agent finishes." : ""}</div>
  {#if expanding}
    <ConnectPrompt context="its research" />
    <div class="shimmer"></div><div class="shimmer" style="width:80%"></div><div class="shimmer" style="width:60%"></div>
  {/if}
{/if}

<!-- Facts but no teaching: offer to have an agent write it, then hold its place with a skeleton while it works. -->
{#if !cur.summaryHtml && cur.facts.length}
  {#if teaching}
    <div class="teach-box pending">
      <div class="teach-head"><span class="spinner"></span><b>Writing the teaching</b></div>
      <p>An agent is writing a summary and explanation, starting from the {cur.facts.length} facts below. It appears here when it is done.</p>
      <ConnectPrompt context="the teaching" />
      <h2>Summary</h2><div class="shimmer"></div><div class="shimmer" style="width:85%"></div>
      <h2>Explanation</h2><div class="shimmer"></div><div class="shimmer" style="width:92%"></div><div class="shimmer" style="width:70%"></div>
    </div>
  {:else}
    <div class="teach-box">
      <div class="teach-head"><Icon name="teach" /><b>No teaching yet</b></div>
      <p>This concept has {cur.facts.length} evidence-backed fact{cur.facts.length > 1 ? "s" : ""}, but no summary or explanation yet. An agent can write one, starting from these facts and exploring around them.</p>
      <button class="btn primary" onclick={e => { (e.currentTarget as HTMLButtonElement).disabled = true; request("teach"); }}><Icon name="teach" /> Write the teaching</button>
    </div>
  {/if}
{/if}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_mouse_events_have_key_events -->
<div class="teaching" use:renderTeaching={teachingParams} onmouseover={highlight} onclick={openFlag}></div>

{#if tailVisuals.length || tailPending.length}
  <h2>Visuals</h2>
  {#each tailVisuals as v (v.id + v.svg.length)}<VisualFigure conceptId={c.id} visual={v} {theme} />{/each}
  {#each tailPending as text (text)}<PendingVisual {text} />{/each}
{/if}

{#if cur.facts.length}
  <details class="section" id="factsSection" open={factsOpen.has(c.id)}
    ontoggle={e => (factsOpen = toggleSet(factsOpen, c.id, (e.currentTarget as HTMLDetailsElement).open))}>
    <summary>Facts<span class="count">({cur.facts.length})</span></summary>
    <Facts />
  </details>
{/if}

{#if flagPop && c.check?.teachingFlags[flagPop.index]}
  <FlagPop check={c.check} index={flagPop.index} rect={flagPop.rect} onclose={() => (flagPop = null)} />
{/if}
