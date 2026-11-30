<script lang="ts">
  import { app, navigate } from "../lib/state.svelte";
  import { closeTips, hoverAt, openTip, tipKey, tips, type TipRef } from "../lib/tips.svelte";
  import Tip from "./Tip.svelte";

  // Previews open on hover over concept links and citations anywhere (the note, the side, the chat, other previews),
  // so they are wired once on the document rather than on each link.
  let openTimer: ReturnType<typeof setTimeout> | undefined, trimTimer: ReturnType<typeof setTimeout> | undefined;

  const levelOf = (node: Element) => { const t = node.closest?.(".tip") as HTMLElement | null; return t ? +t.dataset.level! : 0; };
  const contextId = (node: Element) => { const t = node.closest?.(".tip") as HTMLElement | null; return t ? t.dataset.id! : app.current?.concept.id ?? null; };

  function refOf(link: HTMLElement): TipRef | null {
    if (link.matches("sup.cite")) {
      const id = contextId(link);
      return id ? { kind: "cite", id, fact: +link.dataset.fact!, ev: +link.dataset.ev! } : null;
    }
    return link.dataset.id ? { kind: "concept", id: link.dataset.id, from: contextId(link) } : null;
  }

  function onOver(e: MouseEvent) {
    const target = e.target as Element;
    const link = target.closest?.("a.wl[data-id], sup.cite") as HTMLElement | null;
    const level = levelOf(target);
    clearTimeout(openTimer);
    if (link) {
      const ref = refOf(link);
      if (ref && hoverAt(level + 1)?.key !== tipKey(ref))
        openTimer = setTimeout(() => openTip(level, ref, link.getBoundingClientRect()), 220);
    }
    const keep = link ? level + 1 : level;
    clearTimeout(trimTimer);
    trimTimer = setTimeout(() => closeTips(keep), 380);
  }

  // A concept link goes to the concept in the current view, closing the previews.
  function onClick(e: MouseEvent) {
    const link = (e.target as Element).closest?.("a.wl[data-id]") as HTMLElement | null;
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.button !== 0) return;
    e.preventDefault();
    closeTips(0);
    navigate(link.dataset.id!);
  }
</script>

<svelte:document onmouseover={onOver} onclick={onClick} />
<svelte:window onscroll={() => closeTips(0)} />

<!-- One stacking layer: windows raise among themselves without covering menus and popovers. -->
<div class="tip-layer">
{#each tips as tip (tip.uid)}
  <Tip {tip} />
{/each}
</div>
