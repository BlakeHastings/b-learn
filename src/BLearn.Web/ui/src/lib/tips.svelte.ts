// Nested previews. Hovering a concept link or a citation opens a preview; links inside it open the next level.
// Grabbing a preview's title bar (or resizing, minimizing or expanding it) pins it: it leaves the hover stack and
// stays until closed. Pinned windows survive a reload, kept per store in sessionStorage.
import { storePath } from "./state.svelte";

export interface TipRef { kind: "concept" | "cite"; id: string; from?: string | null; fact?: number; ev?: number }
export interface Tip extends TipRef {
  uid: number;
  key: string;
  level: number;           // position in the hover stack (1 = opened from the page); 0 once pinned
  pinned: boolean;
  anchor: DOMRect | null;  // where the preview first opens
  left: string; top: string; width: string; height: string;
  min: boolean;
  expanded: boolean;
}

export const tips = $state<Tip[]>([]);
let uid = 0;

export const tipKey = (r: TipRef) => (r.kind === "cite" ? `cite-${r.id}-${r.fact}-${r.ev}` : r.id);

/** The hover preview at a stack position (1-based), if any. */
export const hoverAt = (level: number) => tips.find(t => !t.pinned && t.level === level);

/** Closes hover previews deeper than `keep`; pinned windows stay. */
export function closeTips(keep: number) {
  for (let i = tips.length - 1; i >= 0; i--) if (!tips[i].pinned && tips[i].level > keep) tips.splice(i, 1);
}

/** Opens a preview one level deeper than `level` (0 = from the page). */
export function openTip(level: number, ref: TipRef, anchor: DOMRect | null): Tip {
  closeTips(level);
  const tip: Tip = { ...ref, uid: ++uid, key: tipKey(ref), level: level + 1, pinned: false, anchor, left: "", top: "", width: "", height: "", min: false, expanded: false };
  tips.push(tip);
  return tips[tips.length - 1];
}

export function pinTip(tip: Tip) {
  if (tip.pinned) return;
  closeTips(tip.level);
  tip.pinned = true;
  tip.level = 0;           // links inside now open hover previews as if from the page
  savePinned();
}

export function closeTip(tip: Tip) {
  if (!tip.pinned) closeTips(tip.level - 1);
  else {
    const i = tips.indexOf(tip);
    if (i >= 0) tips.splice(i, 1);
  }
  savePinned();
}

export function closeAll() { tips.splice(0, tips.length); }

const pinKey = () => "blearn.pinned." + storePath();
let restoring = false;

export function savePinned() {
  if (restoring || !storePath()) return;
  const list = tips.filter(t => t.pinned).map(t => ({
    kind: t.kind, id: t.id, from: t.from ?? null, fact: t.fact, ev: t.ev,
    left: t.left, top: t.top, width: t.width, height: t.height, min: t.min, expanded: t.expanded,
  }));
  try { sessionStorage.setItem(pinKey(), JSON.stringify(list)); } catch { /* storage off */ }
}

export function restorePinned() {
  closeAll();
  let list: (TipRef & Partial<Tip>)[] = [];
  try { list = JSON.parse(sessionStorage.getItem(pinKey()) || "[]"); } catch { /* none */ }
  restoring = true;
  try {
    for (const w of list) {
      tips.push({
        kind: w.kind, id: w.id, from: w.from ?? null, fact: w.fact, ev: w.ev,
        uid: ++uid, key: tipKey(w), level: 0, pinned: true, anchor: null,
        left: w.left ?? "", top: w.top ?? "", width: w.width ?? "", height: w.height ?? "", min: !!w.min, expanded: !!w.expanded,
      });
    }
  } finally { restoring = false; }
}

/** A pinned window whose concept or evidence is gone removes itself. */
export function dropTip(tip: Tip) {
  const i = tips.indexOf(tip);
  if (i >= 0) tips.splice(i, 1);
  savePinned();
}
