# b-learn

Learn any topic as a graph of atomic concepts you can dive into and climb back out of. Every fact and relationship cites evidence from a source of truth; what a model believes is a lead, never proof.

The design is in [docs/architecture.md](docs/architecture.md).

## What you need

- **An AI coding agent** you already use: Claude Code, Codex, Cursor, Gemini CLI, or any agent that can run shell commands. b-learn does the bookkeeping; your agent does the research, teaching and quizzes.
- **Node.js 18 or later** for the `npx` route below, or nothing at all with the standalone installers. b-learn itself is one self-contained binary; no .NET install is needed.

## Quick start

```sh
npx blearn
```

That opens b-learn in your browser on a store picker. Prefer a standalone install?

```sh
curl -fsSL https://raw.githubusercontent.com/BlakeHastings/b-learn/main/install/install.sh | sh     # macOS, Linux
```
```powershell
irm https://raw.githubusercontent.com/BlakeHastings/b-learn/main/install/install.ps1 | iex          # Windows
```

Then run `blearn`.

1. **Create a store.** Name what you want to learn. A store is one file (by default in `Documents/b-learn`), so work and personal topics never mix.
2. **Attach your agent.** The page shows a line to paste into your agent (also in the Agents panel). It reads `blearn brief get`, works on your requests in parallel, and the header shows it while it listens.
3. **Explore.** Open concepts, ask about any passage, highlight one and choose "Visualize this", and go deeper, sideways or up.

Running `blearn` again opens the copy that is already running. If port 5170 is taken by something else, b-learn picks the next free port.

Builds of the latest `main` are on the edge channel: `npx blearn@edge`. See [docs/releasing.md](docs/releasing.md).

## CLI

Commands are `blearn <resource> <verb>` with the HTTP verbs `get`, `list`, `post`, `put`, `patch` and `delete`, and the web UI serves the same resources under `/api`. For example `blearn concept patch pointer --gloss "..."` is `PATCH /api/concepts/pointer`. `blearn help` lists every command. All commands print JSON. Exit codes: 0 ok, 1 rejected by a rule (the output names the rule), 2 usage, 3 wait timed out, 4 not found.

## Contributing

Building from source, running the tests, and improving the UI with an agent are in [docs/contributing.md](docs/contributing.md).

## License

GPL-3.0. See [LICENSE](LICENSE).
