import { test, expect, seedRust } from "./fixtures";

test.beforeEach(async ({ api, page }) => {
  await seedRust(api);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
});

test("hovering a link previews the concept; links in a preview open the next level", async ({ page, problems }) => {
  // From Ownership, the side links up to Rust, whose summary links back down to ownership.
  await page.goto("/#/c/ownership");
  await expect(page.getByRole("heading", { level: 1, name: "Ownership" })).toBeVisible();
  await page.locator("#side a.wl[data-id=rust]").hover();
  const first = page.locator(".tip[data-level='1']");
  await expect(first.locator(".tt")).toHaveText("Rust");
  await expect(first.locator(".badge.up")).toHaveText("↑ up");
  await expect(first.locator(".ts")).toContainText("Rust manages memory through Ownership");

  await first.locator(".ts a.wl[data-id=ownership]").hover();
  const second = page.locator(".tip[data-level='2']");
  await expect(second.locator(".tt")).toHaveText("Ownership");
  await expect(second.locator(".badge.down")).toHaveText("↓ deeper");

  // Leaving both closes them.
  await page.mouse.move(5, 880);
  await expect(page.locator(".tip")).toHaveCount(0);
  void problems;
});

test("a preview dragged by its bar stays open, expands to the full page, and survives a reload", async ({ page, problems }) => {
  await page.locator(".teaching a.wl[data-id=ownership]").hover();
  const tip = page.locator(".tip");
  await expect(tip.locator(".tt")).toHaveText("Ownership");

  const bar = tip.locator(".tip-grab");
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + 205, box.y + 105, { steps: 5 });
  await page.mouse.up();
  await expect(tip).toHaveClass(/pinned/);
  await page.mouse.move(5, 880);
  await page.waitForTimeout(500);
  await expect(tip).toHaveCount(1);

  await tip.getByRole("button", { name: "Show the full page" }).click();
  await expect(tip).toHaveClass(/expanded/);
  await expect(tip.locator(".tip-body")).toContainText("Open Ownership");

  await page.reload();
  const restored = page.locator(".tip.pinned");
  await expect(restored.locator(".tt")).toHaveText("Ownership");
  await expect(restored).toHaveClass(/expanded/);
  await restored.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".tip")).toHaveCount(0);
  void problems;
});

test("hovering a citation shows its quote and source; expanding shows the captured page", async ({ page, problems }) => {
  await page.locator("#factsSection summary").click();
  await page.locator("sup.cite", { hasText: "ev-own" }).hover();
  const tip = page.locator(".tip");
  await expect(tip.locator(".tt")).toHaveText("ev-own");
  await expect(tip.locator("blockquote")).toHaveText("“Each value in Rust has an owner.”");
  await expect(tip.locator(".meta")).toContainText("Captured by researcher");

  await tip.getByRole("button", { name: "Show the full page" }).click();
  await expect(tip.locator(".snapshot mark")).toHaveText("Each value in Rust has an owner.");
  void problems;
});
