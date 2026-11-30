// Labels and plain-language wording shared across the UI.
import type { Direction, QueueMessage, StoredEvent } from "./api";
import type { IconName } from "./icons";

export const ARROW: Record<Direction, string> = { down: "↓ deeper", up: "↑ up", lateral: "↔ sideways" };
export const DIR_ORDER: Direction[] = ["down", "lateral", "up"];
export const DIRECTION_WORD: Record<Direction, string> = { down: "deeper", lateral: "sideways", up: "up" };

// A concept's status is shown only when it asks something of the reader; "complete" is the normal case and stays quiet.
export const STATUS: Record<string, [string, string]> = {
  stub: ["not researched", "Only a title and a one-line description so far. Visiting it asks an agent to research it."],
  unverified: ["unverified", "Imported text that no cited fact backs yet. Treat it as a lead, not proof."],
  researched: ["no teaching yet", "It has evidence-backed facts, but no summary or explanation has been written from them yet."],
};

export interface Kind { label: string; plural: string; icon: IconName }
export const KINDS: Record<string, Kind> = {
  expand: { label: "Research", plural: "Research", icon: "research" },
  deepen: { label: "Looking further", plural: "Looking further", icon: "deepen" },
  visualize: { label: "Visual", plural: "Visuals", icon: "visual" },
  teach: { label: "Teaching", plural: "Teaching", icon: "teach" },
  ask: { label: "Question", plural: "Questions", icon: "ask" },
  recall: { label: "Quiz questions", plural: "Quiz questions", icon: "quiz" },
  check: { label: "Independent check", plural: "Independent checks", icon: "check" },
};
export const kindOf = (queue: string): Kind => KINDS[queue] ?? { label: queue, plural: queue, icon: "research" };

export const REQUESTED: Record<string, string> = {
  visualize: "Asked an agent to draw it",
  deepen: "Asked an agent to look further",
  expand: "Research requested",
  teach: "Teaching requested",
  recall: "Quiz requested: an agent will write questions",
};

export interface WorkPayload { kind?: string; conceptId?: string; text?: string; factIndex?: number; direction?: Direction; [k: string]: unknown }
export interface Work extends QueueMessage { payload: WorkPayload }

export function parsePayload(m: QueueMessage): WorkPayload {
  try { return JSON.parse(m.payloadJson) ?? {}; } catch { return {}; }
}
export const withPayload = (m: QueueMessage): Work => ({ ...m, payload: parsePayload(m) });
export const kindOfWork = (w: Work) => w.payload.kind || w.queue;

export function workLine(w: Work): string {
  const kind = kindOfWork(w);
  const who = w.state === "leased" ? `an agent (${w.receivedBy || "unknown"}) is working on it` : "waiting for an agent";
  const what: Record<string, string> = {
    expand: "Research",
    deepen: `Looking further${w.payload.direction ? ` (${DIRECTION_WORD[w.payload.direction]})` : ""}`,
    visualize: "Drawing a visual", teach: "Teaching", ask: "Question", recall: "Quiz questions", check: "Independent check",
  };
  const extra = w.payload.text ? `: “${w.payload.text}”` : w.payload.factIndex != null ? ` (fact ${w.payload.factIndex + 1})` : "";
  return `${what[kind] ?? kind}${extra}: ${who}.`;
}

export function ago(ts: string): string {
  const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
  return s < 10 ? "just now" : s < 60 ? `${Math.round(s)}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

export function slug(t: string): string {
  return t.toLowerCase().replace(/#/g, "sharp").replace(/\+/g, "plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
}

/** The last two parts of a path, for showing a store without its whole folder. */
export const shortPath = (p: string) => p.split(/[\\/]/).slice(-2).join("\\");

// The tool an agent runs in. A monogram stands in for each tool; set logo to an image URL to show an official logo.
const HARNESSES: Record<string, { name: string; mono: string; color: string; logo?: string }> = {
  "claude-code": { name: "Claude Code", mono: "CC", color: "#d97757" },
  codex: { name: "Codex", mono: "Cx", color: "#10a37f" },
  "gemini-cli": { name: "Gemini CLI", mono: "G", color: "#4285f4" },
  cursor: { name: "Cursor", mono: "Cu", color: "#5f5e5a" },
};
export function harnessOf(h: string | null) {
  const key = (h || "").split(" ")[0], detail = (h || "").slice(key.length).trim(), known = HARNESSES[key];
  return known
    ? { ...known, detail }
    : { name: key || "Agent", mono: key ? key.slice(0, 2).toUpperCase() : "AI", color: "var(--muted)", detail, logo: undefined };
}

/** Plain-language summary of what changed, or null for changes the learner made themselves. */
export function describe(events: StoredEvent[] | { type: string; stream: string }[], titleOf: (id: string) => string): string | null {
  const count = (t: string) => events.filter(e => e.type === t).length;
  const named = (t: string) => {
    const e = events.find(x => x.type === t);
    return e && e.stream.startsWith("concept:") ? titleOf(e.stream.slice(8)) : "a concept";
  };
  if (count("ReplyPosted")) return "An agent answered your question.";
  if (count("FactsReplaced")) return `New facts on ${named("FactsReplaced")}.`;
  if (count("TeachingReplaced")) return `${named("TeachingReplaced")} has new teaching.`;
  if (count("FactsChecked")) return `${named("FactsChecked")} was independently checked.`;
  if (count("RecallQuestionsReplaced")) return `Quiz questions are ready for ${named("RecallQuestionsReplaced")}.`;
  const stubs = count("ConceptStubCreated");
  if (stubs) return `${stubs} new concept${stubs > 1 ? "s" : ""} to explore.`;
  if (count("EvidenceMarkedStale")) return "Some evidence no longer matches its source.";
  return null;
}

/** Teaching text as plain words, for matching a checker excerpt (which quotes the markdown) against the rendered page. */
export function plainText(md: string, titleOf: (id: string) => string): string {
  return md.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, (_m, id: string) => titleOf(id.trim()))
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`>#]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
