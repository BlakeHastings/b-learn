// Laying out a concept's neighborhood: rows come from direction (up above, this level, deeper below).
import type { GraphView } from "./api";

export const NODE_W = 160, NODE_H = 44, COL = 190, ROW = 110;
const PER_LINE = 7, LINE_H = NODE_H + 30, BAND_GAP = 84;

export interface Point { x: number; y: number; row: number }
export interface Band { row: number; top: number; bottom: number }

/** First pass: breadth-first from the focus, then relaxed until every down edge descends. */
export function layout(g: GraphView): Map<string, Point> {
  const adj = new Map<string, { id: string; dy: number }[]>(g.nodes.map(n => [n.id, []]));
  for (const e of g.edges) {
    if (!adj.has(e.source) || !adj.has(e.target)) continue;
    const dy = e.direction === "down" ? 1 : 0;
    adj.get(e.source)!.push({ id: e.target, dy });
    adj.get(e.target)!.push({ id: e.source, dy: -dy });
  }
  const place = new Map<string, { row: number; hint: number; order: number }>([[g.focus, { row: 0, hint: 0, order: 0 }]]);
  const queue = [g.focus];
  let order = 1;
  while (queue.length) {
    const id = queue.shift()!;
    const p = place.get(id)!;
    let side = 1, lateral = 0;
    const kids = adj.get(id) || [];
    const vertical = kids.filter(k => k.dy !== 0 && !place.has(k.id));
    vertical.forEach((k, i) => {
      place.set(k.id, { row: p.row + k.dy, hint: p.hint + (i - (vertical.length - 1) / 2) * 0.6, order: order++ });
      queue.push(k.id);
    });
    for (const k of kids) {
      if (place.has(k.id)) continue;
      lateral++;
      place.set(k.id, { row: p.row, hint: p.hint + side * Math.ceil(lateral / 2) * 1.1, order: order++ });
      side = -side;
      queue.push(k.id);
    }
  }
  // BFS rows can disagree with edges reached by other paths. Relax until every down edge descends:
  // above the focus move the source up, below it move the target down; the focus stays on row 0.
  const downEdges = g.edges.filter(e => e.direction === "down" && place.has(e.source) && place.has(e.target));
  for (let pass = 0; pass < 50; pass++) {
    let changed = false;
    for (const e of downEdges) {
      const s = place.get(e.source)!, t = place.get(e.target)!;
      if (t.row > s.row) continue;
      if (e.source !== g.focus && (t.row < 0 || e.target === g.focus)) s.row = t.row - 1;
      else if (e.target !== g.focus) t.row = s.row + 1;
      else continue;
      changed = true;
    }
    if (!changed) break;
  }
  const byRow = new Map<number, { id: string; row: number; hint: number; order: number }[]>();
  for (const [id, p] of place) {
    if (!byRow.has(p.row)) byRow.set(p.row, []);
    byRow.get(p.row)!.push({ id, ...p });
  }
  const pos = new Map<string, Point>();
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  for (const [row, items] of byRow) {
    items.sort((a, b) => a.hint - b.hint || a.order - b.order);
    const xs = items.map(it => it.hint * COL);
    for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + COL);   // push apart to avoid overlaps
    // Pushing apart drifts a row rightward. Re-center it: the focus row on the focus, other rows on their mean hint.
    const shift = row === 0 ? -xs[items.findIndex(it => it.id === g.focus)] : mean(items.map(it => it.hint * COL)) - mean(xs);
    items.forEach((it, i) => pos.set(it.id, { x: xs[i] + shift, y: row * ROW, row }));
  }
  return pos;
}

/**
 * Structured layout: within a row, concepts are ordered by the barycenter of their neighbors in other rows (a few
 * sweeps, fewer crossings), and a wide row wraps onto extra lines instead of stretching sideways. Each row is a band.
 */
export function structuredLayout(g: GraphView): { pos: Map<string, Point>; bands: Band[] } {
  const seed = layout(g);
  const rows = new Map<number, { id: string; x: number; bc?: number }[]>();
  for (const n of g.nodes) {
    const p = seed.get(n.id);
    if (!p) continue;
    if (!rows.has(p.row)) rows.set(p.row, []);
    rows.get(p.row)!.push({ id: n.id, x: p.x });
  }
  const keys = [...rows.keys()].sort((a, b) => a - b);
  keys.forEach(r => rows.get(r)!.sort((a, b) => a.x - b.x));
  const nbrs = new Map<string, string[]>(g.nodes.map(n => [n.id, []]));
  for (const e of g.edges) if (nbrs.has(e.source) && nbrs.has(e.target)) { nbrs.get(e.source)!.push(e.target); nbrs.get(e.target)!.push(e.source); }
  const order = new Map<string, number>();
  const reindex = () => keys.forEach(r => { const items = rows.get(r)!; items.forEach((it, i) => order.set(it.id, items.length > 1 ? i / (items.length - 1) : 0.5)); });
  reindex();
  for (let sweep = 0; sweep < 6; sweep++) {
    const pass = sweep % 2 ? [...keys].reverse() : keys;
    for (const r of pass) {
      const items = rows.get(r)!;
      for (const it of items) {
        const other = nbrs.get(it.id)!.filter(id => seed.get(id) && seed.get(id)!.row !== r);
        it.bc = other.length ? other.reduce((s, id) => s + order.get(id)!, 0) / other.length : order.get(it.id);
      }
      items.sort((a, b) => a.bc! - b.bc!);
      reindex();
    }
  }
  // The focus sits in the middle of its row.
  const here = rows.get(0) || [];
  const fi = here.findIndex(it => it.id === g.focus);
  if (fi >= 0) { const [f] = here.splice(fi, 1); here.splice(Math.floor(Math.min(PER_LINE, here.length + 1) / 2), 0, f); }

  const pos = new Map<string, Point>(), bands: Band[] = [];
  let top = 0;
  for (const r of keys) {
    const items = rows.get(r)!, lines = Math.ceil(items.length / PER_LINE);
    for (let l = 0; l < lines; l++) {
      const line = items.slice(l * PER_LINE, (l + 1) * PER_LINE);
      const stagger = l % 2 ? COL / 2 : 0;    // offset alternate lines so edges pass between boxes
      line.forEach((it, i) => pos.set(it.id, { x: (i - (line.length - 1) / 2) * COL + stagger, y: top + l * LINE_H, row: r }));
    }
    bands.push({ row: r, top: top - NODE_H / 2, bottom: top + (lines - 1) * LINE_H + NODE_H / 2 });
    top += (lines - 1) * LINE_H + NODE_H + BAND_GAP;
  }
  // Put the focus at the origin.
  const { x: fx, y: fy } = pos.get(g.focus) || { x: 0, y: 0 };
  for (const p of pos.values()) { p.x -= fx; p.y -= fy; }
  for (const b of bands) { b.top -= fy; b.bottom -= fy; }
  return { pos, bands };
}

/** The SVG path of an edge between two placed concepts. */
export function edgePath(a: Point, b: Point): string {
  if (Math.abs(a.y - b.y) < 1) {
    // Same row: a straight line between neighbors, otherwise an arc over the boxes between them.
    const dir = b.x > a.x ? 1 : -1, arc = 18 + Math.abs(b.x - a.x) * 0.15;
    return Math.abs(b.x - a.x) <= COL * 1.05
      ? `M${a.x + dir * NODE_W / 2},${a.y} L${b.x - dir * NODE_W / 2},${b.y}`
      : `M${a.x},${a.y - NODE_H / 2} C${a.x},${a.y - NODE_H / 2 - arc} ${b.x},${b.y - NODE_H / 2 - arc} ${b.x},${b.y - NODE_H / 2}`;
  }
  const down = b.y > a.y ? 1 : -1, y1 = a.y + down * NODE_H / 2, y2 = b.y - down * NODE_H / 2, my = (y1 + y2) / 2;
  return `M${a.x},${y1} C${a.x},${my} ${b.x},${my} ${b.x},${y2}`;
}
