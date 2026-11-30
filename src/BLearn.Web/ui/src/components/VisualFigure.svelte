<script lang="ts">
  import { untrack } from "svelte";
  import { api, enc, errorText, type VisualView } from "../lib/api";
  import { refreshCurrent, toast } from "../lib/state.svelte";
  import { visualDoc, visualSteps } from "../lib/visuals";
  import Icon from "./Icon.svelte";

  // One visual in its sandboxed frame. The frame reports its height, its step and any error by postMessage.
  let { conceptId, visual, theme }: { conceptId: string; visual: VisualView; theme: string } = $props();

  const key = $derived(`${conceptId}/${visual.id}/${visual.svg.length}`);
  // Built once per figure: rebuilding the document would reload the frame.
  const srcdoc = untrack(() => visualDoc(visual.svg, visualSteps.get(`${conceptId}/${visual.id}/${visual.svg.length}`), theme));
  const kindLabel: Record<string, string> = { stepped: "Steps", interactive: "Interactive", static: "Diagram" };

  let frame = $state<HTMLIFrameElement>();
  let height = $state(160);
  let broken = $state<string | null>(null);
  let confirming = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  function onMessage(e: MessageEvent) {
    if (!frame || e.source !== frame.contentWindow || !e.data || typeof e.data !== "object") return;
    if (e.data.type === "bl-height") height = Math.min(900, Math.max(60, +e.data.h || 0));
    if (e.data.type === "bl-step") visualSteps.set(key, +e.data.n || 1);
    if (e.data.type === "bl-error") broken = String(e.data.message).slice(0, 200);
  }

  // Two clicks: the first asks, the second removes.
  async function remove() {
    if (!confirming) {
      confirming = true;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => (confirming = false), 3000);
      return;
    }
    try {
      await api(`/api/concepts/${enc(conceptId)}/visuals/${enc(visual.id)}`, { method: "DELETE" });
      toast("Visual removed.");
      await refreshCurrent();
    } catch (err) { toast(errorText(err)); }
  }
</script>

<svelte:window onmessage={onMessage} />

<figure class="visual" class:broken={!!broken} data-visual={visual.id} title={broken ? `This visual hit an error: ${broken}` : undefined}>
  <iframe bind:this={frame} sandbox="allow-scripts" allow="" referrerpolicy="no-referrer" title={visual.title} {srcdoc} style:height="{height}px"></iframe>
  <figcaption>
    <span class="vis-kind">{broken ? "Error" : kindLabel[visual.kind] ?? ""}</span><b>{visual.title}</b>
    <button class="icon-btn" class:confirm={confirming} data-visual-remove title={confirming ? "Click again to remove" : "Remove this visual"} onclick={remove}><Icon name="close" /></button>
  </figcaption>
</figure>
