// Not a test: captures screenshots of the main views for reviews and docs. Runs only when SCREENSHOTS names a folder:
//   SCREENSHOTS=../shots npx playwright test screenshots
import { join } from "node:path";
import { test, expect, call, lease, seedRust } from "./fixtures";

const out = process.env.SCREENSHOTS;
test.skip(!out, "set SCREENSHOTS to a folder to capture screenshots");

test("capture the main views", async ({ page, api }) => {
  const shot = (name: string) => page.screenshot({ path: join(out!, `${name}.png`) });
  await call(api, "DELETE", "/api/session");
  await page.goto("/");
  await expect(page.getByText("Create a store")).toBeVisible();
  await shot("picker");

  await seedRust(api);
  await page.goto("/");
  await expect(page.locator("figure.visual iframe")).toBeVisible();
  await page.locator("#factsSection summary").click();
  await page.waitForTimeout(600);
  await shot("concept");

  await page.locator(".teaching a.wl[data-id=ownership]").hover();
  await expect(page.locator(".tip .tt")).toHaveText("Ownership");
  await shot("preview");
  await page.mouse.move(5, 880);
  await expect(page.locator(".tip")).toHaveCount(0);

  await page.locator("#note mark.flagged").click();
  await expect(page.locator(".flag-pop")).toBeVisible();
  await shot("flagged");
  await page.keyboard.press("Escape");

  await page.goto("/#/g/rust");
  await expect(page.locator("#graph g.node.focus")).toBeVisible();
  await page.waitForTimeout(400);
  await page.locator("#graph g.node[data-id=ownership]").hover();
  await shot("graph");

  await page.goto("/#/c/rust");
  await page.locator(".card-tools .kebab").click();
  await page.getByRole("menuitem", { name: "Ask a question" }).click();
  await page.getByLabel("Ask about Rust…").fill("What is an owner?");
  await page.getByLabel("Ask about Rust…").press("Enter");
  const m = (await lease(api, "ask"))!;
  await call(api, "POST", `/api/conversations/${m.payload.conversationId}/replies`, { text: "The **owner** is the variable responsible for a value: when it goes out of scope, the value is dropped. See [[ownership]].", session: "e2e-agent" });
  await call(api, "DELETE", `/api/leases/${m.receipt}`);
  await expect(page.locator("#chat .msg.agent")).toBeVisible();
  await page.waitForTimeout(400);
  await shot("chat");

  await page.locator("#chatToggle").click();
  await call(api, "POST", "/api/concepts/llvm/requests", { kind: "expand" });
  await lease(api, "expand");
  await call(api, "POST", "/api/concepts/rust/requests", { kind: "deepen", direction: "lateral" });
  await page.locator(".agent-pill").click();
  await expect(page.locator(".agent-card.working")).toBeVisible();
  await page.waitForTimeout(400);
  await shot("agents");
});
