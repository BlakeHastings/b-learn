import { test, expect, seedRust, uiState } from "./fixtures";

test.beforeEach(async ({ api, page }) => {
  await seedRust(api);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
});

test("follows a link in the text, keeps a trail, and goes back along it", async ({ page, problems }) => {
  await page.locator(".teaching a.wl[data-id=ownership]").click();
  await expect(page).toHaveURL(/#\/c\/ownership$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ownership" })).toBeVisible();
  const trail = page.getByRole("navigation", { name: "Trail" });
  await expect(trail.getByRole("button")).toHaveText(["Rust", "Ownership"]);
  await expect(trail.locator(".step")).toHaveText(["↓"]);
  await expect(trail.locator(".depth")).toHaveText("depth 1");
  // Ownership is a stub: arriving asks for its research.
  await expect(page.getByText("Research has been requested")).toBeVisible();

  await trail.getByRole("button", { name: "Rust" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
  await expect(trail.getByRole("button")).toHaveText(["Rust"]);
  expect((await uiState(page)).trail.map((t: any) => t.id)).toEqual(["rust"]);
  void problems;
});

test("searches concepts and opens one", async ({ page, problems }) => {
  await page.getByLabel("Search concepts").fill("borr");
  const results = page.getByRole("listbox");
  await expect(results.getByRole("link")).toHaveText([/Borrowing/]);
  await results.getByRole("link", { name: /Borrowing/ }).click();
  await expect(page).toHaveURL(/#\/c\/borrowing$/);
  await expect(page.getByRole("heading", { level: 1, name: "Borrowing" })).toBeVisible();
  await expect(results).toBeHidden();
  void problems;
});

test("an unknown concept says so", async ({ page, problems }) => {
  problems.allow(404, /^\/api\/concepts\/no-such-thing$/);
  await page.goto("/#/c/no-such-thing");
  await expect(page.locator("#note")).toContainText("No concept no-such-thing.");
  void problems;
});

test("the trail survives a reload", async ({ page, problems }) => {
  await page.locator("#side a.wl[data-id=llvm]").click();
  await expect(page.getByRole("heading", { level: 1, name: "LLVM" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "LLVM" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Trail" }).getByRole("button")).toHaveText(["Rust", "LLVM"]);
  void problems;
});
