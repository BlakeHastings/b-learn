<script lang="ts">
  import { app, compose, request } from "../lib/state.svelte";

  // Select text in the note, the chat or a preview to ask about it (or, in the note's own text, to ask for a visual).
  let bar = $state<{ left: number; top: number; text: string; viz: boolean } | null>(null);

  function onUp(e: MouseEvent) {
    if ((e.target as Element).closest?.("#selBar, #chat .chat-compose, #quiz")) return;
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel && !sel.isCollapsed ? sel.toString().trim() : "";
      const host = sel && sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null;
      const hostEl = host && (host.nodeType === 1 ? (host as Element) : host.parentElement);
      const inPage = hostEl?.closest("#note, #chat .chat-body, .tip");
      if (!text || text.length < 3 || text.length > 2000 || !inPage || !app.current) { bar = null; return; }
      const r = sel!.getRangeAt(0).getBoundingClientRect();
      // Visuals explain the concept's own text, so offer one only for a passage of the note.
      const viz = !!hostEl!.closest("#note") && !hostEl!.closest("details.section, figure.visual") && app.current.concept.status !== "stub";
      bar = { left: r.left + window.scrollX, top: r.bottom + window.scrollY + 6, text, viz };
    }, 0);
  }

  function onDown(e: MouseEvent) { if (!(e.target as Element).closest?.("#selBar")) bar = null; }

  function askIt() {
    const text = bar!.text;
    bar = null;
    window.getSelection()?.removeAllRanges();
    compose({ quote: text });
  }
  function visualize() {
    const text = bar!.text.replace(/\s+/g, " ");
    bar = null;
    window.getSelection()?.removeAllRanges();
    request("visualize", { text });
  }
</script>

<svelte:document onmouseup={onUp} onmousedown={onDown} />

{#if bar}
  <div id="selBar" style:left="{bar.left}px" style:top="{bar.top}px">
    <button class="btn primary small" onclick={askIt}>Ask about this</button>
    {#if bar.viz}<button id="vizSel" class="btn small" onclick={visualize}>Visualize this</button>{/if}
  </div>
{/if}
