import { test, expect, seedRust, uiState } from "./fixtures";

test.beforeEach(async ({ api, page }) => {
  await seedRust(api);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Rust" })).toBeVisible();
});

const nodeIds = (page: import("@playwright/test").Page) =>
  page.locator("#graph g.node").evaluateAll(els => els.map(e => (e as SVGGElement).dataset.id).sort());

test("shows the neighborhood as a graph in rows by direction", async ({ page, problems }) => {
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Graph" }).click();
  await expect(page).toHaveURL(/#\/g\/rust$/);
  await expect(page.locator("#graph g.node.focus")).toHaveAttribute("data-id", "rust");
  await expect.poll(() => nodeIds(page)).toEqual(["borrowing", "c-plus-plus", "llvm", "ownership", "rust", "tokio"]);
  await expect(page.locator("#graph .lane")).toHaveText(["UP 1", "THIS LEVEL", "DEEPER 1"]);
  // Up is above the focus, deeper below.
  const y = (id: string) => page.locator(`#graph g.node[data-id='${id}']`).evaluate(e => e.getBoundingClientRect().y);
  expect(await y("tokio")).toBeLessThan(await y("rust"));
  expect(await y("llvm")).toBeGreaterThan(await y("rust"));
  void problems;
});

test("fewer steps out shows fewer concepts; clicking a concept focuses it", async ({ page, problems }) => {
  await page.goto("/#/g/rust");
  await expect(page.locator("#graph g.node.focus")).toHaveAttribute("data-id", "rust");
  await page.getByRole("button", { name: "1", exact: true }).click();
  await expect.poll(() => nodeIds(page)).toEqual(["c-plus-plus", "llvm", "ownership", "rust", "tokio"]);

  await page.locator("#graph g.node[data-id=llvm]").click();
  await expect(page).toHaveURL(/#\/g\/llvm$/);
  await expect(page.locator("#graph g.node.focus")).toHaveAttribute("data-id", "llvm");
  expect((await uiState(page)).concept).toBe("llvm");
  void problems;
});

test("hovering traces a concept's links; zoom and fit move the camera", async ({ page, problems }) => {
  await page.goto("/#/g/rust");
  const world = page.locator("#graphWorld");
  await expect(world).toBeVisible();
  await page.locator("#graph g.node[data-id=ownership]").hover();
  await expect(page.locator("#graph")).toHaveClass(/hovering/);
  await expect(page.locator("#graph g.node.hl")).toHaveCount(3);   // ownership, rust, borrowing

  const scale = async () => Number((await world.getAttribute("transform"))!.match(/scale\(([\d.]+)\)/)![1]);
  const before = await scale();
  await page.getByRole("button", { name: "+" }).click();
  expect(await scale()).toBeCloseTo(before * 1.25, 3);
  await page.getByRole("button", { name: "Fit" }).click();
  expect(await scale()).toBeCloseTo(before, 3);
  void problems;
});
