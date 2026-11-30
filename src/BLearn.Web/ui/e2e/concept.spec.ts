import { test, expect, seedRust, uiState } from "./fixtures";

test.beforeEach(async ({ api, page }) => {
  await seedRust(api);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
});

test("renders the teaching with links coloured by relationship", async ({ page, problems }) => {
  const note = page.locator("#note");
  await expect(note.getByRole("heading", { name: "Summary" })).toBeVisible();
  await expect(note.getByRole("heading", { name: "Explanation" })).toBeVisible();
  await expect(note.locator(".gloss")).toHaveText("A systems programming language.");
  const link = note.locator(".teaching a.wl[data-id=ownership]");
  await expect(link).toHaveText("Ownership");
  await expect(link).toHaveClass(/\bdown\b/);
  // The table of contents follows the note's headings.
  await expect(page.locator("#toc button")).toHaveText(["Summary", "Explanation", "Facts"]);
  void problems;
});

test("lists facts with citations and the checker's verdicts", async ({ page, problems }) => {
  const facts = page.locator("#factsSection");
  await expect(facts).not.toHaveAttribute("open");
  await facts.locator("summary").click();
  await expect(facts.locator(".checked-by")).toContainText("Independently checked by checker");
  const items = facts.locator(".facts li");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator("sup.cite")).toHaveText("[ev-own]");
  await expect(items.nth(0).locator(".verdict.supports")).toHaveText("✓");
  await expect(items.nth(1).locator(".verdict.partial")).toHaveAttribute("title", /Only implied by the source/);
  void problems;
});

test("underlines the passage the checker flagged and explains it", async ({ page, problems }) => {
  const mark = page.locator("#note mark.flagged");
  await expect(mark).toHaveText("Rust is faster than every other language.");
  await mark.click();
  const pop = page.getByRole("dialog", { name: "Not backed by the facts" });
  await expect(pop).toContainText("No fact supports this claim.");
  await pop.getByRole("button", { name: "Ask about this" }).click();
  await expect(pop).toBeHidden();
  await expect(page.locator("#chat .chip")).toContainText("Rust is faster than every other language.");
  void problems;
});

test("plays a stepped visual after the passage it explains, then removes it", async ({ page, problems }) => {
  const fig = page.locator("figure.visual[data-visual=ownership-moves]");
  await expect(fig).toBeVisible();
  // Placed right after the paragraph it quotes, inside the teaching rather than at the end.
  await expect(page.locator(".teaching p:has-text('Every value has a single owner.') + figure.visual")).toHaveCount(1);
  await expect(fig.locator(".vis-kind")).toHaveText("Steps");
  const frame = fig.frameLocator("iframe");
  await expect(frame.locator(".bl-count")).toHaveText("1 / 2");
  await expect(frame.locator(".bl-cap")).toHaveText("The value starts with its first owner.");
  await frame.getByRole("button", { name: "Next step" }).click();
  await expect(frame.locator(".bl-count")).toHaveText("2 / 2");
  // The frame reported its height, so the figure is sized to its content rather than the 160px default.
  await expect.poll(async () => fig.locator("iframe").evaluate(f => (f as HTMLIFrameElement).style.height)).not.toBe("160px");

  const remove = fig.locator("[data-visual-remove]");
  await remove.click();
  await expect(remove).toHaveAttribute("title", "Click again to remove");
  await remove.click();
  await expect(page.getByRole("status")).toContainText("Visual removed.");
  await expect(fig).toHaveCount(0);
  void problems;
});

test("shows neighbors deeper, sideways and up", async ({ page, problems }) => {
  const side = page.locator("#side");
  await expect(side.getByRole("region", { name: "Deeper ↓" }).locator("a.wl")).toHaveText(["LLVM", "Ownership"]);
  await expect(side.getByRole("region", { name: "Sideways ↔" }).locator("a.wl")).toHaveText(["C++"]);
  await expect(side.getByRole("region", { name: "Up ↑" }).locator("a.wl")).toHaveText(["Tokio"]);
  await expect(side.locator("li", { hasText: "LLVM" }).locator(".label")).toContainText("not researched");
  void problems;
});

test("asks an agent to look further from the side, and shows the work on the page", async ({ page, problems }) => {
  await page.getByRole("region", { name: "Sideways ↔" }).getByRole("button", { name: /Look for more sideways/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Asked an agent to look further" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Sideways ↔" }).locator(".sec-more.busy")).toBeVisible();
  await expect(page.locator(".work-badge")).toHaveAttribute("aria-label", "1 request in progress");
  expect((await uiState(page)).openWork).toEqual([{ kind: "deepen", state: "ready" }]);
  void problems;
});

test("marks a concept as known from its action menu", async ({ page, problems }) => {
  await page.locator(".card-tools .kebab").click();
  await page.getByRole("menuitem", { name: "I know this" }).click();
  await expect(page.getByRole("status")).toContainText("Marked as known.");
  expect((await uiState(page)).known).toContain("rust");
  await page.locator(".card-tools .kebab").click();
  await expect(page.getByRole("menuitem", { name: "Marked as known" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  void problems;
});

test("quizzes the learner and records the score", async ({ page, problems }) => {
  await page.locator(".card-tools .kebab").click();
  await page.getByRole("menuitem", { name: "Test me (2)" }).click();
  const quiz = page.getByRole("dialog", { name: "Quiz" });
  await expect(quiz).toContainText("question 1 of 2");
  await quiz.getByLabel("Your answer").fill("one");
  await quiz.getByRole("button", { name: "Show answer" }).click();
  await expect(quiz.locator(".answer")).toContainText("Exactly one.");
  await quiz.getByRole("button", { name: "I got it" }).click();
  await expect(quiz).toContainText("question 2 of 2");
  await quiz.getByRole("button", { name: "Show answer" }).click();
  await quiz.getByRole("button", { name: "I missed it" }).click();
  await expect(quiz.getByRole("heading", { name: "1 of 2" })).toBeVisible();
  await quiz.getByRole("button", { name: "Done" }).click();
  await expect(quiz).toBeHidden();
  void problems;
});
