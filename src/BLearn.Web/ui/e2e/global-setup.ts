import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// A clean start for each run: stores and the recent-stores list live in two subfolders of the scratch folder.
// Only those subfolders are cleared, so pointing BLEARN_E2E_DIR somewhere else never deletes anything else there.
export default function globalSetup() {
  const scratch = process.env.BLEARN_E2E_DIR ?? join(tmpdir(), "blearn-e2e");
  for (const sub of ["config", "stores"]) {
    rmSync(join(scratch, sub), { recursive: true, force: true });
    mkdirSync(join(scratch, sub), { recursive: true });
  }
}
