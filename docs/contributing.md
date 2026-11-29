# Contributing

## Build and run from source

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download).

```sh
git clone https://github.com/BlakeHastings/b-learn.git
cd b-learn
dotnet run --project src/BLearn.Cli            # opens the UI
dotnet run --project src/BLearn.Cli -- help    # the CLI
dotnet test
```

The UI is a single page, `src/BLearn.Web/wwwroot/index.html`, embedded in the binary, so changes to it need a rebuild and a restart of `blearn`.

A store opened by a newer build may be upgraded in place (the schema version is in `src/BLearn.Infrastructure.Sqlite/Schema.cs`); older builds then refuse it. Try changes on a copy of a store, not the one you learn from.

## Layout

| Project | Role |
|---|---|
| `src/BLearn.Domain` | Aggregates, value objects, domain events, invariants |
| `src/BLearn.Application` | Command handlers, policies, read models, ports, the agent brief |
| `src/BLearn.Infrastructure.Sqlite` | Repositories, schema, event log, work queue |
| `src/BLearn.Infrastructure.Markdown` | Legacy import and one-way markdown export |
| `src/BLearn.Infrastructure.Fetching` | Fetching web pages and local files for evidence |
| `src/BLearn.Web` | Local web UI (embedded page and HTTP API) |
| `src/BLearn.Cli` | The `blearn` command, which also hosts the UI |
| `tests/` | Domain tests (no database) and integration tests (real SQLite files) |

Rules that can be checked by code live in the domain with tests (formats, citations, links that need edges, visual format). Guidance that needs judgment lives in the agent brief (`src/BLearn.Application/AgentBrief.cs`) and stays short and loose.

## Improving the UI with an agent

Open the UI with `?agentation=1` (for example `http://localhost:5170/?agentation=1`) to show the [Agentation](https://www.agentation.com/) toolbar. Click elements, write notes, and your coding agent reads them through the Agentation MCP server (`claude mcp add agentation -- npx -y agentation-mcp server`, default `http://localhost:4747`). To use another endpoint, pass its URL as the value. The toolbar loads React and Agentation from esm.sh, so it needs a network connection. It is off by default.

## Releasing

See [releasing.md](releasing.md).
