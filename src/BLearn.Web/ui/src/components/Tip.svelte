<script lang="ts" module>
  // Pinned windows stack in the order they were last touched.
  let zTop = 42;
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { closeTip, pinTip, savePinned, type Tip } from "../lib/tips.svelte";
  import { clamp } from "../lib/position";
  import { hrefOf } from "../lib/state.svelte";
  import Icon from "./Icon.svelte";
  import ConceptTipBody from "./ConceptTipBody.svelte";
  import CiteTipBody from "./CiteTipBody.svelte";

  // A preview window. Grabbing its bar, resizing it from the corner, minimizing or expanding it pins it.
  let { tip }: { tip: Tip } = $props();
  let el = $state<HTMLDivElement>();
  let head = $state<{ title: string; href: string | null; external: boolean; canExpand: boolean }>({ title: "", href: null, external: false, canExpand: false });
  let dragging = $state(false);
  let savedHeight = "";

  onMount(() => {
    if (tip.anchor && el) {
      const r = tip.anchor, w = el.offsetWidth, h = el.offsetHeight, pad = 8;
      tip.left = Math.min(Math.max(pad, r.left), innerWidth - w - pad) + "px";
      let top = r.bottom + 6;
      if (top + h > innerHeight - pad) top = Math.max(pad, r.top - h - 6);
      tip.top = top + "px";
    }
    // Keep a pinned window's size when the learner resizes it.
    let t: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      if (!tip.pinned || !el || tip.min) return;
      clearTimeout(t);
      t = setTimeout(() => { if (el && el.style.width) { tip.width = el.style.width; tip.height = el.style.height; savePinned(); } }, 300);
    });
    if (el) ro.observe(el);
    return () => ro.disconnect();
  });

  let z = $state(0);
  function raise() { z = ++zTop; }

  function grab(e: PointerEvent) {
    if (e.button !== 0 || (e.target as Element).closest("button, a")) return;
    e.preventDefault();
    pinTip(tip);
    raise();
    const bar = e.currentTarget as HTMLElement, r = el!.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
    bar.setPointerCapture(e.pointerId);
    dragging = true;
    const move = (ev: PointerEvent) => {
      tip.left = clamp(ev.clientX - ox, 80 - r.width, innerWidth - 80) + "px";
      tip.top = clamp(ev.clientY - oy, 0, innerHeight - 32) + "px";
    };
    const up = () => { bar.removeEventListener("pointermove", move); dragging = false; savePinned(); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up, { once: true });
    bar.addEventListener("pointercancel", up, { once: true });
  }

  // The native resize handle belongs to the tip element itself, so a press on the tip (not a child) is a resize.
  function pressFrame(e: PointerEvent) {
    if (e.target === el) { pinTip(tip); raise(); }
  }

  function toggleMin() {
    pinTip(tip);
    if (!tip.min) { savedHeight = tip.height; tip.height = ""; tip.min = true; }
    else { tip.height = savedHeight; tip.min = false; }
    savePinned();
  }

  function toggleExpand() {
    pinTip(tip);
    if (tip.min) { tip.min = false; tip.height = savedHeight; }
    // Fix the current height first, so the longer content scrolls inside the window instead of growing it.
    if (!tip.height && el) tip.height = el.offsetHeight + "px";
    tip.expanded = !tip.expanded;
    savePinned();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="tip level-{tip.level || 1}" class:pinned={tip.pinned} class:min={tip.min} class:expanded={tip.expanded} class:dragging
  data-level={tip.level} data-id={tip.id} data-key={tip.key} bind:this={el} onpointerdown={pressFrame}
  style:z-index={z || undefined} style:left={tip.left || undefined} style:top={tip.top || undefined} style:width={tip.width || undefined} style:height={tip.min ? undefined : tip.height || undefined}>
  <div class="tip-bar" title={tip.pinned ? undefined : "Drag to keep this open"} onpointerdown={grab}>
    {#if head.href}
      <a class="tt" href={head.href} target={head.external ? "_blank" : undefined} rel={head.external ? "noopener" : undefined}
        title={head.external ? "Open the source" : "Go to this page"}>{head.title}</a>
    {:else}
      <span class="tt">{head.title}</span>
    {/if}
    <span class="tip-grab"></span>
    {#if head.canExpand}
      <button title={tip.expanded ? "Back to the preview" : "Show the full page"} onclick={toggleExpand}><Icon name={tip.expanded ? "collapse" : "expand"} /></button>
    {/if}
    <button title={tip.min ? "Restore" : "Minimize"} onclick={toggleMin}><Icon name={tip.min ? "restore" : "minimize"} /></button>
    <button title="Close" onclick={() => closeTip(tip)}><Icon name="close" /></button>
  </div>
  <div class="tip-body">
    {#if tip.kind === "cite"}
      <CiteTipBody {tip} onhead={h => (head = h)} />
    {:else}
      <ConceptTipBody {tip} onhead={h => (head = { ...h, href: hrefOf(tip.id) })} />
    {/if}
  </div>
</div>
