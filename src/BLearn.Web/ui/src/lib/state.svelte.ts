// App state and the actions that change it. Components read `app` and call these functions; nothing else talks to the API
// for shared state, so every view stays consistent (and window.__blearn can report it for tests and debugging).
import {
  api, enc, errorText,
  type AgentsStatus, type CommandResult, type ConceptPayload, type Conversation, type Direction, type Relation, type Session,
} from "./api";
import { REQUESTED, describe, withPayload, type Work } from "./words";

export type View = "concept" | "graph";
export type Panel = "agents" | "settings" | "stores" | null;
export interface TrailStep { id: string; title: string; via: Direction | null }
export interface Draft { quote?: string | null; factIndex?: number | null }
export interface MenuItem { icon?: string; label?: string; sub?: string; title?: string; disabled?: boolean; separator?: boolean; run?: () => void; card?: boolean }

export const app = $state({
  booted: false,
  session: null as Session | null,
  known: [] as string[],
  current: null as ConceptPayload | null,
  missing: null as string | null,          // a concept id that does not exist
  view: "concept" as View,
  hops: 2,
  trail: [] as TrailStep[],
  agents: { connected: false, agents: [] } as AgentsStatus,
  agentsLoaded: false,
  panel: null as Panel,
  toast: null as { text: string; n: number } | null,
  menu: null as { items: MenuItem[]; rect: DOMRect; alignLeft: boolean; owner: HTMLElement } | null,
  quiz: false,
  /** Bumped whenever the open store's data may have changed; views that load their own data watch it. */
  version: 0,
  chat: {
    min: true,
    convId: null as string | null,
    conv: null as Conversation | null,
    scope: "concept" as "concept" | "all",
    draft: null as Draft | null,
    unread: false,
    list: [] as Conversation[],
    text: "",
    focus: 0,                              // bumped to ask the compose box for focus
  },
});

// ---------- small helpers ----------
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastN = 0;
export function toast(text: string) {
  app.toast = { text, n: ++toastN };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (app.toast = null), 3500);
}

const cache = new Map<string, Promise<ConceptPayload>>();
const relCache = new Map<string, Promise<Relation | null>>();

export function getConcept(id: string): Promise<ConceptPayload> {
  if (!cache.has(id)) cache.set(id, api<ConceptPayload>(`/api/concepts/${enc(id)}`).catch(e => { cache.delete(id); throw e; }));
  return cache.get(id)!;
}
export function getRelation(from: string, to: string): Promise<Relation | null> {
  const k = from + "|" + to;
  if (!relCache.has(k)) relCache.set(k, api<Relation>(`/api/edges/${enc(from)}/${enc(to)}`).catch(() => null));
  return relCache.get(k)!;
}
function invalidate() { cache.clear(); relCache.clear(); }

export const storePath = () => app.session?.store?.path ?? "";
const trailKey = () => "blearn.trail." + storePath();
function saveTrail() { try { sessionStorage.setItem(trailKey(), JSON.stringify(app.trail)); } catch { /* storage off */ } }
function loadTrail() { try { app.trail = JSON.parse(sessionStorage.getItem(trailKey()) || "[]"); } catch { app.trail = []; } }

export const openWork = (p: ConceptPayload | null): Work[] => (p?.concept.openWork ?? []).map(withPayload);
export const isKnown = (id: string) => app.known.includes(id);
export const deepening = (p: ConceptPayload, dir: Direction | null = null) =>
  openWork(p).some(w => (w.payload.kind === "deepen" || w.queue === "deepen") && (w.payload.direction || null) === dir);

export function titleOf(id: string): string {
  const c = app.current?.concept;
  if (c?.id === id) return c.title;
  const nb = c?.neighbors.find(n => n.id === id);
  return nb ? nb.title : id.replace(/-/g, " ").replace(/\b\w/g, ch => ch.toUpperCase());
}

/** The line to paste into the learner's own agent. `brief get` finds the store open in this app by asking it on its port. */
export function attachLine(): string {
  const port = location.port && location.port !== "5170" ? ` --port ${location.port}` : "";
  return `Run \`${app.session?.exe ?? "blearn"}${port} brief get\` and follow it: orchestrate b-learn work for the store I have open, until I tell you to stop.`;
}

// ---------- boot and stores ----------
export async function boot() {
  app.session = await api<Session>("/api/session");
  app.booted = true;
  if (!app.session.store) { app.current = null; return; }
  loadTrail();
  await refreshLearner();
  await route();
}

export async function refreshSession() {
  try { app.session = await api<Session>("/api/session"); } catch { /* keep what we had */ }
}

export async function refreshLearner() {
  if (!app.session?.store) return;
  try { app.known = await api<string[]>("/api/learner/known"); } catch { /* keep */ }
}

/** Opens a store; resolves to an error message, or null when it opened. */
export async function openStore(path: string): Promise<string | null> {
  try {
    await api("/api/session", { method: "POST", body: { path } });
    resetForStore();
    await boot();
    return null;
  } catch (e) { return errorText(e); }
}

export async function createStore(body: { path: string; name: string; rootTitle: string; rootGloss: string | null; private: boolean; webSource: boolean }) {
  await api("/api/stores", { method: "POST", body });
  resetForStore();
  await boot();
}

/** Closes this store and returns to the picker to open or create another. */
export async function switchStore() {
  await api("/api/session", { method: "DELETE" });
  resetForStore();
  history.replaceState(null, "", location.pathname + location.search);
  await boot();
}

function resetForStore() {
  app.panel = null;
  app.current = null;
  app.missing = null;
  app.trail = [];
  app.menu = null;
  app.quiz = false;
  app.chat.convId = null;
  app.chat.conv = null;
  app.chat.list = [];
  app.chat.draft = null;
  invalidate();
}

export async function setArchived(path: string, archived: boolean) {
  try {
    await api("/api/stores", { method: "PATCH", body: { path, archived } });
    await refreshSession();
    toast(archived ? "Store archived. It stays on disk; find it under Archived." : "Store restored.");
  } catch (e) { toast(errorText(e)); }
}

/** Deletes a store after the learner typed its name. Deleting the open store returns to the picker. */
export async function deleteStore(path: string, confirm: string) {
  const wasOpen = storePath().toLowerCase() === path.toLowerCase();
  await api(`/api/stores?path=${enc(path)}&confirm=${enc(confirm)}`, { method: "DELETE" });
  try { sessionStorage.removeItem("blearn.pinned." + path); } catch { /* storage off */ }
  toast("Store deleted.");
  if (wasOpen) {
    resetForStore();
    history.replaceState(null, "", location.pathname + location.search);
    await boot();
  } else await refreshSession();
}

// ---------- routing: #/c/<id> is a concept's note, #/g/<id> its graph ----------
export function parseHash(): { view: View; id: string } | null {
  const m = location.hash.match(/^#\/(c|g)\/(.+)$/);
  return m ? { view: m[1] === "g" ? "graph" : "concept", id: decodeURIComponent(m[2]) } : null;
}

export function hrefOf(id: string, view: View = app.view) { return `#/${view === "graph" ? "g" : "c"}/${enc(id)}`; }

/** Goes to a concept, keeping the current view unless one is given. */
export function navigate(id: string, view: View = app.view) { location.hash = hrefOf(id, view); }

export async function route() {
  if (!app.session?.store) return;
  const h = parseHash() ?? { view: "concept" as View, id: app.session.store.root };
  app.view = h.view;
  if (app.current?.concept.id !== h.id) await go(h.id);
}

async function go(id: string, { refresh = false } = {}) {
  const from = app.current?.concept.id;
  let data: ConceptPayload;
  try { data = await getConcept(id); }
  catch { app.current = null; app.missing = id; return; }
  app.missing = null;

  if (!refresh) {
    const rel = from && from !== id ? await getRelation(from, id) : null;
    const via = rel?.direction ?? null;
    const idx = app.trail.findIndex(t => t.id === id);
    if (idx >= 0 && idx < app.trail.length - 1) app.trail = app.trail.slice(0, idx + 1);
    else if (!app.trail.length || app.trail[app.trail.length - 1].id !== id) app.trail.push({ id, title: data.concept.title, via });
    if (from && from !== id) api("/api/learner/visits", { method: "POST", body: { conceptId: id, from, direction: via } }).catch(() => {});
    saveTrail();
  }
  app.current = data;
  // Reaching a stub asks for its research; the queue ignores duplicates.
  if (!refresh && data.concept.status === "stub" && !data.concept.openWork.length) {
    api(`/api/concepts/${enc(id)}/requests`, { method: "POST", body: { kind: "expand" } })
      .then(() => { cache.delete(id); return getConcept(id); })
      .then(d => { if (app.current?.concept.id === id) app.current = d; })
      .catch(() => {});
  }
  if (!refresh) {
    if (app.chat.scope === "concept") loadChatList();
    window.scrollTo(0, 0);
  }
}

/** Reloads everything shown for the open store, keeping the reader's place. */
export async function refreshCurrent() {
  invalidate();
  await refreshSession();
  await refreshLearner();
  app.version++;
  if (app.current) await go(app.current.concept.id, { refresh: true });
}

// ---------- requests and the learner ----------
export async function request(kind: string, extra: Record<string, unknown> = {}, id = app.current?.concept.id) {
  if (!id) return;
  try {
    await api(`/api/concepts/${enc(id)}/requests`, { method: "POST", body: { kind, ...extra } });
    toast(`${REQUESTED[kind] ?? "Requested"}. Waiting for an agent.`);
    await refreshCurrent();
  } catch (e) { toast(errorText(e)); }
}

export async function toggleKnown(id: string) {
  const known = isKnown(id);
  try {
    await api(`/api/learner/known/${enc(id)}`, { method: known ? "DELETE" : "PUT" });
    await refreshLearner();
    toast(known ? "No longer marked as known." : "Marked as known.");
  } catch (e) { toast(errorText(e)); }
}

/** Brings a concept's note into view, for actions that work on the page in focus. */
export async function showConcept(id: string) {
  if (app.current?.concept.id === id && app.view === "concept") return;
  navigate(id, "concept");
  const start = Date.now();
  while (app.current?.concept.id !== id && Date.now() - start < 5000) await new Promise(r => setTimeout(r, 30));
}

export async function startQuiz() {
  if (!app.current) return;
  if (!app.current.concept.recallQuestions.length) return request("recall");
  app.quiz = true;
}

// ---------- chat ----------
/** Opens the chat on a new question, optionally anchored to a quote or a fact. */
export function compose(draft: Draft) {
  app.chat.draft = draft;
  app.chat.convId = null;
  app.chat.conv = null;
  app.chat.min = false;
  app.chat.focus++;
}

export function toggleChat(open?: boolean) {
  app.chat.min = open === undefined ? !app.chat.min : !open;
  if (!app.chat.min) { app.chat.unread = false; app.chat.focus++; }
}

/** Sends a question (new or follow-up) and opens its conversation. */
export async function ask({ text, quote = null, factIndex = null, conversationId = null }:
  { text: string; quote?: string | null; factIndex?: number | null; conversationId?: string | null }) {
  if (!app.current) return;
  try {
    const r = await api<CommandResult>("/api/questions", { method: "POST", body: { conceptId: app.current.concept.id, text, quote, factIndex, conversationId } });
    const asked = r.events.find(e => e.type === "QuestionAsked");
    const id = conversationId || (asked ? JSON.parse(asked.payloadJson).conversationId : null);
    app.chat.draft = null;
    app.chat.min = false;
    if (id) await openConversation(id);
    loadChatList();
  } catch (e) { toast(errorText(e)); }
}

export async function openConversation(id: string) {
  app.chat.convId = id;
  app.chat.conv = await api<Conversation>(`/api/conversations/${enc(id)}`);
  app.chat.focus++;
}

export function closeConversation() { app.chat.convId = null; app.chat.conv = null; }

export async function loadChatList() {
  const q = app.chat.scope === "concept" && app.current ? `?concept=${enc(app.current.concept.id)}` : "";
  app.chat.list = await api<Conversation[]>(`/api/conversations${q}`).catch(() => []);
}

async function refreshChat(answered: boolean) {
  await loadChatList();
  if (app.chat.convId) app.chat.conv = await api<Conversation>(`/api/conversations/${enc(app.chat.convId)}`).catch(() => app.chat.conv);
  if (answered && app.chat.min) app.chat.unread = true;
}

// ---------- agents: they attach themselves; the UI shows who is listening ----------
export async function loadAgents() {
  if (!app.session?.store) return;
  try { applyAgents(await api<AgentsStatus>("/api/agents")); } catch { /* no store */ }
}

/** Applies a new connection state and tells the learner about changes that matter to them. */
function applyAgents(next: AgentsStatus) {
  const before = app.agents;
  if (app.agentsLoaded) {
    if (!before.connected && next.connected) toast("Your agent is connected.");
    else if (before.connected && !next.connected) toast("Your agent disconnected. Requests will wait until one is attached.");
    for (const a of next.agents) {
      const was = before.agents.find(b => b.session === a.session);
      if (a.work && a.work.messageId !== was?.work?.messageId && a.work.queue !== "check") {
        const what: Record<string, string> = { expand: "researching", ask: "answering your question", teach: "writing teaching", recall: "writing quiz questions" };
        toast(`Your agent is ${what[a.work.queue] ?? "working"}${a.work.conceptId ? ` (${a.work.conceptId})` : ""}.`);
      }
    }
  }
  app.agents = next;
  app.agentsLoaded = true;
}

export const liveAgents = () => app.agents.agents.filter(a => a.state !== "offline");
export const busyAgents = () => app.agents.agents.filter(a => a.state === "working");

// ---------- live updates ----------
let source: EventSource | null = null;
export function connectEvents() {
  source?.close();
  const es = (source = new EventSource("/api/events/stream"));
  let refreshTimer: ReturnType<typeof setTimeout> | undefined, queueTimer: ReturnType<typeof setTimeout> | undefined;
  es.addEventListener("changes", ev => {
    const events = (JSON.parse((ev as MessageEvent).data) as { type: string; stream: string }[]).filter(e => e.type !== "ConceptVisited");
    if (!events.length) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const message = describe(events, titleOf);
      if (message) toast(message);
      await refreshCurrent();
      if (events.some(e => e.type === "ReplyPosted" || e.type === "QuestionAsked")) await refreshChat(events.some(e => e.type === "ReplyPosted"));
    }, 300);
  });
  es.addEventListener("store", () => { boot().then(loadAgents); });
  es.addEventListener("agents", ev => applyAgents(JSON.parse((ev as MessageEvent).data)));
  // Work finished, released or cancelled: refresh what shows open work.
  es.addEventListener("queue", () => {
    clearTimeout(queueTimer);
    queueTimer = setTimeout(refreshCurrent, 300);
  });
  es.onerror = () => { es.close(); setTimeout(connectEvents, 2000); };
}

// ---------- a read-only view of the state, for tests and debugging in the browser console ----------
declare global { interface Window { __blearn: { state: () => unknown } } }
window.__blearn = {
  state: () => ({
    store: app.session?.store?.path ?? null,
    concept: app.current?.concept.id ?? null,
    view: app.view,
    hops: app.hops,
    trail: app.trail.map(t => ({ ...t })),
    known: [...app.known],
    agentsConnected: app.agents.connected,
    panel: app.panel,
    chat: { min: app.chat.min, conversation: app.chat.convId, awaitingReply: app.chat.conv?.awaitingReply ?? null, messages: app.chat.conv?.messages.length ?? 0 },
    openWork: openWork(app.current).map(w => ({ kind: w.payload.kind || w.queue, state: w.state })),
    version: app.version,
  }),
};
