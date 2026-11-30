import { test, expect, call, lease, seedRust, uiState } from "./fixtures";

test.beforeEach(async ({ api, page }) => {
  await seedRust(api);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
});

test("a question waits for an agent, and the agent's answer arrives live", async ({ page, api, problems }) => {
  await expect(page.locator(".agent-pill")).toHaveText(/No agent connected/);
  await page.locator(".card-tools .kebab").click();
  await page.getByRole("menuitem", { name: "Ask a question" }).click();
  const chat = page.getByRole("complementary", { name: "Questions" });
  const box = chat.getByLabel("Ask about Rust…");
  await expect(box).toBeFocused();
  await box.fill("What is an owner?");
  await box.press("Enter");

  await expect(chat.locator(".msg.learner")).toHaveText("What is an owner?");
  await expect(chat.locator(".chat-body .connect.warn")).toContainText("No agent is connected");
  expect((await uiState(page)).chat.awaitingReply).toBe(true);

  // The learner's agent takes the question: the pill shows it working.
  const m = (await lease(api, "ask"))!;
  expect(m.payload.text).toBe("What is an owner?");
  await expect(page.locator(".agent-pill.working")).toBeVisible();
  await expect(chat.locator(".waiting")).toContainText("Your agent is answering");

  await call(api, "POST", `/api/conversations/${m.payload.conversationId}/replies`, { text: "The variable responsible for a value. See [[ownership]].", session: "e2e-agent" });
  await call(api, "DELETE", `/api/leases/${m.receipt}`);
  await expect(chat.locator(".msg.agent")).toContainText("The variable responsible for a value.");
  await expect(chat.locator(".msg.agent a.wl[data-id=ownership]")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "An agent answered your question." })).toBeVisible();
  await expect(page.locator(".agent-pill.ready")).toBeVisible();

  // A follow-up goes into the same conversation.
  await chat.getByLabel("Follow up…").fill("And borrowing?");
  await chat.getByRole("button", { name: "Send" }).click();
  await expect(chat.locator(".msg.learner")).toHaveText(["What is an owner?", "And borrowing?"]);

  // Back to the list: the conversation is there, waiting again.
  await chat.getByTitle("All conversations").click();
  await expect(chat.locator("button.conv")).toContainText("waiting for an answer");
  void problems;
});

test("selecting text offers to ask about it or to draw it", async ({ page, problems }) => {
  const p = page.locator(".teaching p", { hasText: "The compiler checks each borrow" });
  await p.selectText();
  await p.dispatchEvent("mouseup");
  const bar = page.locator("#selBar");
  await expect(bar.getByRole("button", { name: "Ask about this" })).toBeVisible();
  await bar.getByRole("button", { name: "Visualize this" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Asked an agent to draw it" })).toBeVisible();
  // The requested visual holds its place after the passage until an agent draws it.
  await expect(page.locator(".teaching p:has-text('The compiler checks each borrow') + figure.visual.pending")).toContainText("Drawing a visual of");

  await p.selectText();
  await p.dispatchEvent("mouseup");
  await bar.getByRole("button", { name: "Ask about this" }).click();
  await expect(page.locator("#chat .chip")).toContainText("The compiler checks each borrow before the program runs.");
  void problems;
});

test("the Agents panel lists the work queue and cancels requests", async ({ page, api, problems }) => {
  await call(api, "POST", "/api/concepts/rust/requests", { kind: "deepen", direction: "down" });
  await call(api, "POST", "/api/concepts/llvm/requests", { kind: "expand" });
  await page.locator(".agent-pill").click();
  const panel = page.getByRole("dialog", { name: "Agents" });
  await expect(panel.locator(".connect.warn")).toContainText("No agent is connected.");
  await expect(panel.locator(".q-item")).toHaveCount(2);
  await expect(panel.locator(".q-group")).toHaveText([/Looking further waiting · 1/, /Research waiting · 1/]);

  // An agent takes one: it moves to In progress and the agent appears as connected.
  await lease(api, "expand");
  await expect(panel.locator(".agent-card")).toContainText("e2e-agent");
  await expect(panel.locator(".q-item.working")).toContainText("LLVM");

  await panel.locator(".q-item.waiting").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Request cancelled." })).toBeVisible();
  await expect(panel.locator(".q-item")).toHaveCount(1);
  void problems;
});

test("a concept with facts but no teaching offers to have it written", async ({ page, api, problems }) => {
  await call(api, "PUT", "/api/concepts/llvm/facts", [{ text: "LLVM generates machine code.", evidence: ["ev-llvm"] }]);
  for (const m of await call(api, "GET", "/api/messages")) await call(api, "DELETE", `/api/messages/${m.id}`);
  await page.goto("/#/c/llvm");
  await expect(page.locator(".teach-box")).toContainText("No teaching yet");
  await page.getByRole("button", { name: "Write the teaching" }).click();
  await expect(page.locator(".teach-box.pending")).toContainText("Writing the teaching");
  await expect(page.locator(".teach-box.pending .connect.warn")).toBeVisible();
  void problems;
});
