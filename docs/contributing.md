# Contributing

## Build and run from source

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js](https://nodejs.org) 20.19 or newer (the build compiles the UI).

```sh
git clone https://github.com/BlakeHastings/b-learn.git
cd b-learn
dotnet run --project src/BLearn.Cli            # opens the UI
dotnet run --project src/BLearn.Cli -- help    # the CLI
dotnet test
```

## The UI

The UI is a Svelte 5 + TypeScript app in `src/BLearn.Web/ui`, built with Vite and embedded in the binary, which stays one self-contained file. Building `BLearn.Web` runs `npm ci` (first time) and `npm run build`, then embeds `ui/dist`. Pass `-p:SkipUiBuild=true` to embed an existing `dist` without running npm.

| Where | What |
|---|---|
| `src/lib/state.svelte.ts` | App state and every action that changes it (navigation, requests, chat, agents, live updates) |
| `src/lib/api.ts` | The HTTP client and the types of what the API returns |
| `src/components/` | One component per part of the page: `Note`, `Side`, `Graph`, `Tips`, `Chat`, panels |
| `e2e/` | End-to-end tests (Playwright) |

To work on the UI with hot reload, keep `blearn` running for the API and start Vite:

```sh
dotnet run --project src/BLearn.Cli -- serve --no-open   # API on http://localhost:5170
cd src/BLearn.Web/ui
npm run dev                                               # UI on http://localhost:5173, /api forwarded to 5170
npm run check                                             # type-check
```

Set `BLEARN_URL` to forward `/api` to another port. In the browser console, `__blearn.state()` reports what the app believes (open store, concept, trail, open work, chat).

### End-to-end tests

The tests drive the real UI in Chromium against a real `blearn serve` and real store files. They seed stores through the same HTTP API agents use, and stand in for an agent by leasing work and posting replies. A test fails on any script error, console error or unexpected HTTP error.

```sh
dotnet build src/BLearn.Cli -c Release      # the server the tests start
cd src/BLearn.Web/ui
npx playwright install chromium             # once
npm run e2e
```

Stores and the recent-stores list go to a scratch folder (`BLEARN_E2E_DIR`, default `<temp>/blearn-e2e`), never your own. A failing test keeps a trace in `test-results/`: open it with `npx playwright show-trace <trace.zip>` to step through every action with its DOM, console and network calls. `SCREENSHOTS=<folder> npx playwright test screenshots` captures the main views.

A store opened by a newer build may be upgraded in place (the schema version is in `src/BLearn.Infrastructure.Sqlite/Schema.cs`); older builds then refuse it. Try changes on a copy of a store, not the one you learn from.

## Layout

| Project | Role |
|---|---|
| `src/BLearn.Domain` | Aggregates, value objects, domain events, invariants |
| `src/BLearn.Application` | Command handlers, policies, read models, ports, the agent brief |
| `src/BLearn.Infrastructure.Sqlite` | Repositories, schema, event log, work queue |
| `src/BLearn.Infrastructure.Markdown` | Legacy import and one-way markdown export |
| `src/BLearn.Infrastructure.Fetching` | Fetching web pages and local files for evidence |
| `src/BLearn.Web` | Local web UI (embedded pages and HTTP API); `ui/` is the Svelte project |
| `src/BLearn.Cli` | The `blearn` command, which also hosts the UI |
| `tests/` | Domain tests (no database) and integration tests (real SQLite files) |

Rules that can be checked by code live in the domain with tests (formats, citations, links that need edges, visual format). Guidance that needs judgment lives in the agent brief (`src/BLearn.Application/AgentBrief.cs`) and stays short and loose.

## Improving the UI with an agent

Open the UI with `?agentation=1` (for example `http://localhost:5170/?agentation=1`) to show the [Agentation](https://www.agentation.com/) toolbar. Click elements, write notes, and your coding agent reads them through the Agentation MCP server (`claude mcp add agentation -- npx -y agentation-mcp server`, default `http://localhost:4747`). To use another endpoint, pass its URL as the value. The toolbar loads React and Agentation from esm.sh, so it needs a network connection. It is off by default.

## Releasing

See [releasing.md](releasing.md).
