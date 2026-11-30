import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// End-to-end tests drive the real UI against a real blearn server and real store files.
// The server is the built CLI (dotnet build first), or BLEARN_E2E_EXE to test a published binary.
// BLEARN_CONFIG_DIR keeps the recent-stores list in a scratch folder, so tests never touch the learner's own.
const port = Number(process.env.BLEARN_E2E_PORT ?? 5391);
export const scratch = process.env.BLEARN_E2E_DIR ?? join(tmpdir(), "blearn-e2e");
const dll = resolve(import.meta.dirname, "../../BLearn.Cli/bin/Release/net10.0/blearn.dll");
const server = process.env.BLEARN_E2E_EXE ? `"${process.env.BLEARN_E2E_EXE}"` : `dotnet "${dll}"`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  // One server holds one open store, so tests run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    // A failing test keeps a trace: every action, DOM snapshot, console message and network call, viewable with
    // `npx playwright show-trace`. That is how to see what the page did.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1400, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 900 } } }],
  webServer: {
    command: `${server} serve --port ${port} --no-open`,
    url: `http://localhost:${port}/api/session`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { BLEARN_CONFIG_DIR: join(scratch, "config") },
    stdout: "pipe",
  },
});
