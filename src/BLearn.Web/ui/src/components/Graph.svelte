<script lang="ts">
  import { api, enc, type GraphView, type QueueMessage } from "../lib/api";
  import { app, navigate } from "../lib/state.svelte";
  import { closeTips } from "../lib/tips.svelte";
  import { NODE_H, NODE_W, edgePath, structuredLayout, type Band, type Point } from "../lib/graphLayout";
  import { clamp } from "../lib/position";
  import { parsePayload } from "../lib/words";
  import ViewSwitch from "./ViewSwitch.svelte";

  // The graph is an infinite canvas: the SVG fills the window below the header and a camera pans and zooms it.
  let g = $state<GraphView | null>(null);
  let pos = $state(new Map<string, Point>());
  let bands = $state<Band[]>([]);
  let busy = $state(new Set<string>());
  let bounds = $state<{ minX: number; minY: number; maxX: number; maxY: number; focus?: Point } | null>(null);
  let cam = $state({ x: 0, y: 0, k: 1 });     // screen = world × k + (x, y)
  let camKey = "";
  let hover = $state<string | null>(null);
  let allLinks = $state(false);
  let panning = $state(false);
  let svg = $state<SVGSVGElement>();
  let bar = $state<HTMLDivElement>();
  let wrapHeight = $state(400);

  const focusId = $derived(app.current?.concept.id);

  $effect(() => {
    const id = focusId, hops = app.hops;
    void app.version;
    if (id) load(id, hops);
  });

  async function load(id: string, hops: number) {
    const [graph, open] = await Promise.all([
      api<GraphView>(`/api/concepts/${enc(id)}/graph?hops=${hops}`),
      api<QueueMessage[]>("/api/messages").catch(() => [] as QueueMessage[]),
    ]);
    if (id !== focusId) return;
    const laid = structuredLayout(graph);
    const xs = [...laid.pos.values()].map(p => p.x), ys = [...laid.pos.values()].map(p => p.y);
    g = graph;
    pos = laid.pos;
    bands = laid.bands;
    busy = new Set(open.map(m => parsePayload(m).conceptId).filter((x): x is string => !!x));
    bounds = {
      minX: Math.min(...xs) - NODE_W / 2 - 130, maxX: Math.max(...xs) + NODE_W / 2 + 30,
      minY: Math.min(...ys) - NODE_H / 2 - 50, maxY: Math.max(...ys) + NODE_H / 2 + 30,
      focus: laid.pos.get(graph.focus),
    };
    size();
    // Keep the camera when the same graph re-renders (agent events); fit it when the focus or the depth changes.
    const key = `${graph.focus}|${hops}`;
    if (key !== camKey) { camKey = key; requestAnimationFrame(fit); }
  }

  function size() {
    const header = document.querySelector("header");
    wrapHeight = Math.max(240, innerHeight - (header?.getBoundingClientRect().bottom ?? 90));
  }

  /** Fits the whole graph below the toolbar; when it is too big to read whole, centers on the focus instead. */
  function fit() {
    if (!bounds || !svg) return;
    const W = svg.clientWidth, H = svg.clientHeight;
    const top = (bar?.offsetHeight ?? 40) + 24, pad = 40;
    const { minX, minY, maxX, maxY, focus } = bounds;
    const f = Math.min((W - 2 * pad) / (maxX - minX), (H - top - pad) / (maxY - minY));
    const k = clamp(f, 0.3, 1.25);
    cam = f >= 0.3 || !focus
      ? { k, x: (W - (maxX - minX) * k) / 2 - minX * k, y: top + (H - top - pad - (maxY - minY) * k) / 2 - minY * k }
      : { k, x: W / 2 - focus.x * k, y: top + (H - top) / 2 - focus.y * k };
  }

  function zoomAt(px: number, py: number, factor: number) {
    const k = clamp(cam.k * factor, 0.15, 3);
    const wx = (px - cam.x) / cam.k, wy = (py - cam.y) / cam.k;
    cam = { k, x: px - wx * k, y: py - wy * k };
  }

  let drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    // A press that barely moves is a click on a node, not a pan.
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) { drag.moved = true; svg!.setPointerCapture(e.pointerId); panning = true; closeTips(0); }
    cam = { ...cam, x: drag.cx + dx, y: drag.cy + dy };
  }
  function up() { drag = null; panning = false; }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    const r = svg!.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  }

  // Hovering a concept shows all its links and dims everything it is not connected to.
  const linked = $derived.by(() => {
    if (!hover || !g) return null;
    const s = new Set([hover]);
    for (const e of g.edges) if (e.source === hover || e.target === hover) { s.add(e.source); s.add(e.target); }
    return s;
  });

  const short = (t: string) => (t.length > 22 ? t.slice(0, 21) + "…" : t);
  const laneLabel = (row: number) => (row === 0 ? "THIS LEVEL" : row < 0 ? `UP ${-row}` : `DEEPER ${row}`);
</script>

<svelte:window onresize={() => { size(); }} />

<div id="graphView">
  <div class="graph-bar" bind:this={bar}>
    <ViewSwitch active="graph" />
    <span>Steps out:</span>
    {#each [1, 2, 3] as h (h)}
      <button class="btn small" class:primary={app.hops === h} onclick={() => (app.hops = h)}>{h}</button>
    {/each}
    <span class="legend">
      <span><i style="background:var(--down)"></i>down (built on, requires, is a, part)</span>
      <span><i style="background:var(--lateral)"></i>sideways</span>
      <span><i style="background:var(--stub);height:0;border-top:2px dashed var(--stub)"></i>unverified edge</span>
    </span>
    <label class="check"><input type="checkbox" bind:checked={allLinks} /> All links</label>
    <span>Hover a concept to trace its links. Drag to pan, scroll to zoom, click to focus.</span>
  </div>
  <div class="graph-wrap" class:panning style:height="{wrapHeight}px" style:background-size="{24 * cam.k}px {24 * cam.k}px" style:background-position="{cam.x}px {cam.y}px">
    <svg id="graph" bind:this={svg} class:all-links={allLinks} class:hovering={!!hover} role="img" aria-label="Concept graph"
      onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={wheel}>
      <defs>
        <marker id="arrow-down" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--down)" /></marker>
        <marker id="arrow-lateral" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--lateral)" /></marker>
      </defs>
      {#if g && bounds}
        <g id="graphWorld" transform="translate({cam.x},{cam.y}) scale({cam.k})">
          {#each bands as b (b.row)}
            <rect class="band" class:here={b.row === 0} x={bounds.minX} y={b.top - 22} width={bounds.maxX - bounds.minX} height={b.bottom - b.top + 44} rx="12" />
            <text class="lane" x={bounds.minX + 14} y={b.top - 4}>{laneLabel(b.row)}</text>
          {/each}
          {#each g.edges as e (e.source + "|" + e.target + "|" + e.type)}
            {@const a = pos.get(e.source)}
            {@const b = pos.get(e.target)}
            {#if a && b}
              <!-- Structure (down edges) and the focus's own links always show; other sideways links appear on hover or with "All links". -->
              <path class="edge {e.direction}" class:legacy={e.legacy} class:extra={e.direction !== "down" && e.source !== g.focus && e.target !== g.focus}
                class:hl={hover !== null && (e.source === hover || e.target === hover)}
                data-a={e.source} data-b={e.target} d={edgePath(a, b)} marker-end="url(#arrow-{e.direction})">
                <title>{e.source} {e.type} {e.target}{e.legacy ? " (unverified)" : ""}</title>
              </path>
            {/if}
          {/each}
          {#each g.nodes as n (n.id)}
            {@const p = pos.get(n.id)}
            {#if p}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <g class="node {n.status}" class:focus={n.id === g.focus} class:hl={linked?.has(n.id)} data-id={n.id} role="link" tabindex="-1"
                transform="translate({p.x - NODE_W / 2},{p.y - NODE_H / 2})"
                onclick={() => navigate(n.id, "graph")} onmouseenter={() => (hover = n.id)} onmouseleave={() => (hover = null)}>
                <rect width={NODE_W} height={NODE_H} rx="8" />
                <text x={NODE_W / 2} y="19" text-anchor="middle">{short(n.title)}</text>
                <text class="sub" x={NODE_W / 2} y="34" text-anchor="middle">{n.status}</text>
                {#if busy.has(n.id)}
                  <circle class="work-dot" cx={NODE_W - 8} cy="8" r="4"><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite" /></circle>
                {/if}
              </g>
            {/if}
          {/each}
        </g>
      {/if}
    </svg>
  </div>
  <div class="zoom-ctl">
    <button class="btn" title="Zoom in" onclick={() => zoomAt(svg!.clientWidth / 2, svg!.clientHeight / 2, 1.25)}>+</button>
    <button class="btn" title="Zoom out" onclick={() => zoomAt(svg!.clientWidth / 2, svg!.clientHeight / 2, 0.8)}>−</button>
    <button class="btn" title="Fit the graph to the window" onclick={fit}>Fit</button>
  </div>
</div>
