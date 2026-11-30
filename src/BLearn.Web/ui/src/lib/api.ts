// Client for the blearn HTTP API. The types mirror the C# read models (camelCase JSON).

export type Direction = "down" | "lateral" | "up";

export interface SourceView { name: string; system: string; scope: string; minTrust: string }

export interface StoreInfo {
  path: string;
  name: string;
  root: string;
  private: boolean;
  sources: SourceView[];
  conceptsByStatus: Record<string, number>;
  evidence: number;
  staleEvidence: number;
  legacyEdges: number;
  latestEventSeq: number;
}

export interface RecentStore { path: string; name: string; openedAt: string; exists: boolean; archived: boolean }

export interface Session {
  store: StoreInfo | null;
  recent: RecentStore[];
  version: string;
  defaultFolder: string;
  defaultWebScope: string;
  exe: string;
}

export interface ConceptSummary { id: string; title: string; gloss: string; status: string }

export interface EvidenceView {
  id: string; source: string; sourceSystem: string; locator: string; quote: string; trust: string; stale: boolean;
  meetsMinTrust: boolean; capturedBy: string; reconfirmedBy: string | null; retrievedAt: string; snapshotHash: string;
}

export interface FactCheckView { verdict: "supports" | "partial" | "unsupported"; note: string | null }
export interface TeachingFlagView { excerpt: string; note: string }
export interface CheckView { session: string; at: string; teachingFlags: TeachingFlagView[] }
export interface RecallQuestionView { index: number; prompt: string; answer: string; factIndexes: number[] }
export interface VisualView { id: string; title: string; anchor: string | null; kind: string; svg: string }

export interface NeighborView {
  id: string; title: string; gloss: string; status: string; direction: Direction; label: string; edgeType: string;
  legacy: boolean; evidenceIds: string[]; source: string; target: string;
}

export interface QueueMessage {
  id: number; queue: string; dedupKey: string | null; payloadJson: string; state: string; attempts: number;
  createdAt: string; leaseUntil: string | null; receipt: string | null; receivedBy: string | null; lastError: string | null;
}

export interface ConceptDetail {
  id: string; title: string; gloss: string; status: string; aliases: string[];
  summary: string | null; explanation: string | null; teachingLegacy: boolean;
  neighbors: NeighborView[]; openWork: QueueMessage[]; check: CheckView | null;
  recallQuestions: RecallQuestionView[]; visuals: VisualView[];
}

export interface FactPayload { index: number; html: string; verified: boolean; evidence: EvidenceView[]; check: FactCheckView | null }

/** GET /api/concepts/{id}: the concept plus its text rendered to HTML (mentions of neighbors become links). */
export interface ConceptPayload {
  concept: ConceptDetail;
  glossHtml: string;
  summaryHtml: string;
  explanationHtml: string;
  facts: FactPayload[];
}

export interface Relation { direction: Direction; label: string; legacy: boolean }

export interface GraphNode { id: string; title: string; status: string; hops: number }
export interface GraphEdge { source: string; target: string; type: string; direction: Direction; legacy: boolean }
export interface GraphView { focus: string; nodes: GraphNode[]; edges: GraphEdge[] }

export interface AgentWork { messageId: number; queue: string; conceptId: string | null; text: string | null }
export interface AgentView {
  session: string; state: string; activity: string | null; work: AgentWork | null; harness: string | null;
  managed: boolean; lastSeen: string; queues: string[]; completed: number;
}
export interface AgentsStatus { connected: boolean; agents: AgentView[] }

export interface ChatMessage { ordinal: number; role: "learner" | "agent"; text: string; at: string; html: string }
export interface Conversation {
  id: string; conceptId: string; conceptTitle: string; quote: string | null; factIndex: number | null; factText: string | null;
  startedAt: string; awaitingReply: boolean; messages: ChatMessage[];
}

export interface StoredEvent { seq: number; type: string; stream: string; at: string; payloadJson: string }
export interface CommandResult { accepted: boolean; events: StoredEvent[]; violation: string | null; message: string | null }

export interface Snapshot { hash: string; mediaType: string; content: string; createdAt: string }

export class ApiError extends Error {
  constructor(public status: number, message: string, public data: unknown) {
    super(message);
  }
}

/** Calls the API. JSON in and out; a failed call throws ApiError with the server's message. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new ApiError(res.status, data?.message || data?.error || res.statusText, data);
  return data as T;
}

/** The message to show for a failed call. */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const enc = encodeURIComponent;
