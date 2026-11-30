// Finding passages in rendered teaching: the checker and visuals quote the markdown, the page shows HTML.

interface Hit { sn: Text; so: number; en: Text; eo: number }

/** Finds rendered text, ignoring markup, case and runs of whitespace. Returns its start and end text positions, or null. */
export function findText(root: Element, target: string, skip: string): Hit | null {
  if (!target) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT,
    { acceptNode: n => (n.parentElement?.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let text = "";
  const at: [Text, number][] = [];
  for (let n: Node | null; (n = walker.nextNode());) {
    const t = n as Text;
    for (let i = 0; i < t.data.length; i++) {
      const ws = /\s/.test(t.data[i]);
      if (ws && (text === "" || text.endsWith(" "))) continue;
      text += ws ? " " : t.data[i].toLowerCase();
      at.push([t, i]);
    }
  }
  const start = text.indexOf(target);
  if (start < 0) return null;
  const [sn, so] = at[start], [en, eo] = at[start + target.length - 1];
  return { sn, so, en, eo };
}

/** The block a passage sits in, so a figure can follow it (a list item yields its whole list). */
export function blockOf(node: Node): Element | null {
  const el = node.parentElement?.closest("li, p, blockquote, pre, table, h3, h4") ?? null;
  return el?.tagName === "LI" ? el.closest("ul, ol") : el;
}

/** Wraps the found passage in <mark class="flagged" data-flag=index>, one mark per text node it spans. */
export function markText(root: Element, hit: Hit, index: number) {
  const nodes: Text[] = [];
  const all = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let inside = false;
  for (let n: Node | null; (n = all.nextNode());) {
    if (n === hit.sn) inside = true;
    if (inside) nodes.push(n as Text);
    if (n === hit.en) break;
  }
  for (const n of nodes) {
    const from = n === hit.sn ? hit.so : 0, to = n === hit.en ? hit.eo + 1 : n.data.length;
    if (to <= from || !n.data.slice(from, to).trim()) continue;
    const r = document.createRange();
    r.setStart(n, from);
    r.setEnd(n, to);
    const m = document.createElement("mark");
    m.className = "flagged";
    m.dataset.flag = String(index);
    r.surroundContents(m);
  }
}
