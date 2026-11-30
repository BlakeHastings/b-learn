// Menus. Actions belong to resource kinds, not to pages: any view that shows a concept renders an ActionMenu for it,
// and the menu loads the concept and lists the actions that apply, so an action works wherever its resource appears.
import {
  app, compose, deepening, getConcept, isKnown, openStore, openWork, request, showConcept, startQuiz, switchStore, toast, toggleKnown,
  type MenuItem,
} from "./state.svelte";
import { shortPath } from "./words";

export function openMenu(owner: HTMLElement, items: MenuItem[], alignLeft: boolean) {
  app.menu = { items, rect: owner.getBoundingClientRect(), alignLeft, owner };
}

/** Toggles a menu from its button: a second click closes it. */
export async function toggleMenu(owner: HTMLElement, load: () => MenuItem[] | Promise<MenuItem[]>, alignLeft = false) {
  if (app.menu?.owner === owner) { app.menu = null; return; }
  app.menu = null;
  openMenu(owner, await load(), alignLeft);
}

export async function conceptActions(id: string): Promise<MenuItem[]> {
  const d = await getConcept(id);
  const work = openWork(d);
  const researching = work.some(w => w.payload.kind === "expand");
  const items: MenuItem[] = [];
  if (d.concept.status === "unverified")
    items.push({ icon: "research", label: researching ? "Research requested" : "Research this", disabled: researching, run: () => request("expand", {}, id) });
  if (d.facts.length)
    items.push({
      icon: "quiz", label: d.concept.recallQuestions.length ? `Test me (${d.concept.recallQuestions.length})` : "Test me",
      run: async () => { await showConcept(id); startQuiz(); },
    });
  if (d.concept.status !== "stub")
    items.push({ icon: "deepen", label: deepening(d) ? "Looking further…" : "Look into this more", disabled: deepening(d), run: () => request("deepen", {}, id) });
  items.push({ icon: "ask", label: "Ask a question", run: async () => { await showConcept(id); compose({}); } });
  items.push({ icon: isKnown(id) ? "knownOn" : "known", label: isKnown(id) ? "Marked as known" : "I know this", run: () => toggleKnown(id) });
  return items;
}

export function storeMenu(): MenuItem[] {
  const s = app.session!;
  return [
    { card: true },
    { icon: "settings", label: "Store settings", separator: true, run: () => (app.panel = "settings") },
    ...s.recent.filter(r => r.exists && !r.archived && r.path !== s.store?.path).slice(0, 6).map((r, i) => ({
      icon: "store", label: r.name, sub: shortPath(r.path), title: r.path, separator: i === 0,
      run: async () => { const err = await openStore(r.path); if (err) toast(err); },
    })),
    { icon: "folder", label: "Open or create a store…", separator: true, run: () => switchStore() },
    { icon: "archive", label: "Manage stores…", run: () => (app.panel = "stores") },
  ];
}
