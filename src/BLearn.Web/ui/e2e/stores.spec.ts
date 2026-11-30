import { test, expect, call, seedRust, storeFile, uiState } from "./fixtures";

test.beforeEach(async ({ api }) => {
  await call(api, "DELETE", "/api/session");
});

test("creates a store from the picker and opens its first concept", async ({ page, problems }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "b-learn" })).toBeVisible();
  await expect(page.getByText("Create a store")).toBeVisible();

  const path = storeFile("go");
  await page.getByLabel("What do you want to learn?").fill("Go");
  await expect(page.getByLabel("Name")).toHaveValue("Learning Go");
  await page.getByLabel("Saved to").fill(path);
  await page.getByRole("button", { name: "Create" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Go" })).toBeVisible();
  await expect(page.locator(".store-btn")).toHaveText(/Learning Go/);
  // A new concept is a stub: visiting it asks for research, and with no agent attached the page says how to attach one.
  await expect(page.getByText("Research has been requested")).toBeVisible();
  await expect(page.locator("#note .connect.warn")).toContainText("No agent is connected");
  await expect(page.locator("#note pre.attach")).toContainText("brief get");
  await expect.poll(async () => (await uiState(page)).openWork).toEqual([{ kind: "expand", state: "ready" }]);
  void problems;
});

test("opens a recent store, shows its card, and switches back to the picker", async ({ page, api, problems }) => {
  await seedRust(api, { open: false });
  await page.goto("/");
  await page.locator(".recent li", { hasText: "Learning Rust" }).first().getByRole("button", { name: "Open" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();

  await page.locator(".store-btn").click();
  const menu = page.getByRole("menu");
  await expect(menu.locator(".store-card")).toContainText("Learning Rust");
  await expect(menu.locator(".sc-stats")).toContainText("5 evidence");
  await menu.getByRole("menuitem", { name: /Open or create a store/ }).click();
  await expect(page.getByText("Create a store")).toBeVisible();
  void problems;
});

test("store settings: add a source, make the store private", async ({ page, api, problems }) => {
  await seedRust(api);
  await page.goto("/");
  await page.locator(".store-btn").click();
  await page.getByRole("menuitem", { name: "Store settings" }).click();
  const panel = page.getByRole("dialog", { name: "Store settings" });
  await expect(panel.locator(".q-item", { hasText: "docs" })).toBeVisible();

  await panel.getByLabel("Source name").fill("handbook");
  await panel.getByLabel("Source system").selectOption("file");
  await panel.getByLabel("Source scope").fill("The team handbook");
  await panel.getByRole("button", { name: "Add" }).click();
  await expect(panel.locator(".q-item", { hasText: "handbook" })).toContainText("local files · The team handbook");

  await panel.getByLabel(/Private:/).check();
  await expect(page.locator("header .pill.private")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("now private");
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeHidden();
  void problems;
});

test("manage stores: archive, restore and delete with the name typed", async ({ page, api, problems }) => {
  const doomed = storeFile("doomed");
  await call(api, "POST", "/api/stores", { path: doomed, name: "Doomed", rootTitle: "Doomed", rootGloss: null, private: false, webSource: false });
  await seedRust(api);
  await page.goto("/");
  await page.locator(".store-btn").click();
  await page.getByRole("menuitem", { name: /Manage stores/ }).click();
  const panel = page.getByRole("dialog", { name: "Stores" });
  const row = panel.locator(".store-row", { hasText: "Doomed" });

  await row.getByRole("button", { name: "Archive" }).click();
  await expect(panel.getByRole("heading", { name: /Archived \(1\)/ })).toBeVisible();
  await row.getByRole("button", { name: "Restore" }).click();
  await expect(panel.getByRole("heading", { name: /Archived/ })).toBeHidden();

  await row.getByRole("button", { name: "Delete" }).click();
  const confirm = row.getByRole("button", { name: "Delete forever" });
  await expect(confirm).toBeDisabled();
  await row.getByLabel("Type the store name to confirm").fill("Doomed");
  await confirm.click();
  await expect(page.getByRole("status")).toContainText("Store deleted.");
  await expect(panel.locator(".store-row", { hasText: "Doomed" })).toHaveCount(0);
  void problems;
});
