// Shared helpers for the end-to-end tests: a page fixture that fails on any script error or unexpected HTTP error,
// a seeded store built through the same HTTP API agents use, and a stand-in agent.
import { test as base, expect, request as pwRequest, type APIRequestContext, type Page } from "@playwright/test";
import { join } from "node:path";
import { tmpdir } from "node:os";

const scratch = process.env.BLEARN_E2E_DIR ?? join(tmpdir(), "blearn-e2e");
let storeCount = 0;

/** A unique store file in the scratch folder. */
export const storeFile = (name: string) => join(scratch, "stores", `${name}-${Date.now()}-${++storeCount}.blearn`);

interface Problems { errors: string[]; allow: (status: number, pathPattern: RegExp) => void }

export const test = base.extend<{ problems: Problems; api: APIRequestContext }>({
  // Every test watches the page: uncaught errors, console errors and HTTP errors fail it unless the test expected them.
  problems: async ({ page }, use) => {
    const errors: string[] = [];
    const allowed: { status: number; path: RegExp }[] = [
      // Asking how two concepts relate answers 404 when they are not neighbors; the UI expects that.
      { status: 404, path: /^\/api\/edges\// },
    ];
    page.on("pageerror", e => errors.push(`page error: ${e.message}`));
    page.on("console", m => {
      // The browser also logs failed requests to the console; those are judged by status below instead.
      if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(`console: ${m.text()}`);
    });
    page.on("response", r => {
      const url = new URL(r.url());
      if (r.status() < 400 || !url.pathname.startsWith("/")) return;
      if (allowed.some(a => a.status === r.status() && a.path.test(url.pathname))) return;
      errors.push(`HTTP ${r.status()} ${r.request().method()} ${url.pathname}`);
    });
    await use({ errors, allow: (status, path) => allowed.push({ status, path }) });
    expect(errors, "the page had errors").toEqual([]);
  },
  api: async ({ baseURL }, use) => {
    const ctx = await pwRequest.newContext({ baseURL });
    await use(ctx);
    await ctx.dispose();
  },
});
export { expect };

/** Calls the API and fails with the server's message when it refuses. */
export async function call(api: APIRequestContext, method: string, path: string, data?: unknown) {
  const r = await api.fetch(path, { method, data, headers: { "Content-Type": "application/json" } });
  const text = await r.text();
  if (!r.ok()) throw new Error(`${method} ${path} -> ${r.status()}: ${text}`);
  return text ? JSON.parse(text) : null;
}

export const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><title>Ownership moves</title><desc>A value moves from one owner to another.</desc>
<rect data-step="1" x="10" y="15" width="60" height="30" rx="6" fill="var(--bl-c1)"/><text data-caption="1">The value starts with its first owner.</text>
<rect data-step="2" x="130" y="15" width="60" height="30" rx="6" fill="var(--bl-c2)"/><text data-caption="2">Assigning it moves ownership.</text></svg>`;

/**
 * A store about Rust with everything the UI shows: teaching that links to neighbors, facts with citations and checker
 * verdicts, a flagged passage, a stepped visual, quiz questions, and neighbors deeper, sideways and up.
 */
export async function seedRust(api: APIRequestContext, { open = true } = {}) {
  const path = storeFile("rust");
  await call(api, "POST", "/api/stores", { path, name: "Learning Rust", rootTitle: "Rust", rootGloss: "A systems programming language.", private: false, webSource: false });
  await call(api, "POST", "/api/sources", { name: "docs", system: "file", scope: "Test fixtures standing in for official docs" });
  const evidence = (id: string, quote: string, page: string) => call(api, "POST", "/api/evidence", {
    id, source: "docs", quote, session: "researcher", locator: `https://doc.rust-lang.org/${page}`,
    snapshotText: `Introduction. ${quote} More text follows here about the topic.`,
  });
  await evidence("ev-own", "Each value in Rust has an owner.", "book/ownership.html");
  await evidence("ev-llvm", "Rust uses LLVM as its code generator.", "rustc/codegen.html");
  await evidence("ev-borrow", "References borrow a value without taking ownership.", "book/references.html");
  await evidence("ev-cpp", "Rust and C++ both compile to native code.", "book/foreword.html");
  await evidence("ev-tokio", "Tokio is an asynchronous runtime for Rust.", "tokio/intro.html");

  const concept = (id: string, title: string, gloss: string, from: string, edgeType: string, ev: string) =>
    call(api, "POST", "/api/concepts", { id, title, gloss, link: { from, edgeType, evidence: [ev] } });
  await concept("ownership", "Ownership", "Rules for which variable owns a value.", "rust", "composed-of", "ev-own");
  await concept("llvm", "LLVM", "A compiler backend.", "rust", "built-on", "ev-llvm");
  await concept("borrowing", "Borrowing", "Using a value through a reference.", "ownership", "related", "ev-borrow");
  await concept("c-plus-plus", "C++", "Another systems language.", "rust", "contrasts-with", "ev-cpp");
  // Up: Tokio is built on Rust, so from Rust it is a level up.
  await call(api, "POST", "/api/concepts", { id: "tokio", title: "Tokio", gloss: "An asynchronous runtime." });
  await call(api, "POST", "/api/edges", { from: "tokio", type: "built-on", to: "rust", evidence: ["ev-tokio"] });

  await call(api, "PUT", "/api/concepts/rust/facts", [
    { text: "Each value in Rust has an [[ownership|owner]].", evidence: ["ev-own"] },
    { text: "Rust compiles through [[llvm|LLVM]].", evidence: ["ev-llvm"] },
  ]);
  await call(api, "PUT", "/api/concepts/rust/teaching", {
    summary: "Rust manages memory through [[ownership]] instead of a garbage collector.",
    explanation: "Every value has a single owner.\n\nThe compiler checks each borrow before the program runs.\n\nRust is faster than every other language.",
  });
  await call(api, "PUT", "/api/concepts/rust/check", {
    session: "checker",
    facts: [{ index: 0, verdict: "supports", note: null }, { index: 1, verdict: "partial", note: "Only implied by the source." }],
    teaching: [{ excerpt: "Rust is faster than every other language.", note: "No fact supports this claim." }],
  });
  await call(api, "PUT", "/api/concepts/rust/visuals/ownership-moves", { title: "Ownership moves", anchor: "Every value has a single owner.", svg: SVG });
  await call(api, "PUT", "/api/concepts/rust/recall-questions", [
    { prompt: "How many owners can a value have at once?", answer: "Exactly one.", facts: [0] },
    { prompt: "What does Rust compile through?", answer: "LLVM.", facts: [1] },
  ]);
  // Agents attached to the store would take these; tests start with an empty queue.
  for (const m of await call(api, "GET", "/api/messages")) await call(api, "DELETE", `/api/messages/${m.id}`);
  if (!open) await call(api, "DELETE", "/api/session");
  return path;
}

/** A stand-in for the learner's agent: takes one message from a queue, the way `blearn lease post` does. */
export async function lease(api: APIRequestContext, queue: string, session = "e2e-agent") {
  const r = await api.fetch(`/api/queues/${queue}/leases`, { method: "POST", data: { session }, headers: { "Content-Type": "application/json" } });
  if (r.status() === 204) return null;
  if (!r.ok()) throw new Error(`lease ${queue} -> ${r.status()}: ${await r.text()}`);
  const m = await r.json();
  return { ...m, payload: JSON.parse(m.payloadJson) } as { id: number; receipt: string; payload: Record<string, any> };
}

/** The UI's own read-only report of its state (window.__blearn), for asserting on what the app believes. */
export const uiState = (page: Page) => page.evaluate(() => (window as any).__blearn.state()) as Promise<any>;
