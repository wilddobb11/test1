import { expect, problemsOf, readProducts, test } from "./fixtures.js";

const visibleProducts = readProducts().filter((product) => product.visible !== false);

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#grid .card").first()).toBeVisible();
});

test("renders every visible product and no hidden one", async ({ page }) => {
  await expect(page.locator("#grid .card")).toHaveCount(visibleProducts.length);
  for (const hidden of readProducts().filter((product) => product.visible === false)) {
    await expect(page.locator("#grid")).not.toContainText(hidden.name);
  }
});

test("loads without console errors or failed requests (CSP enforced)", async ({ page }) => {
  expect(problemsOf(page)).toEqual([]);
});

test("each category chip filters the grid and Todos resets it", async ({ page }) => {
  const categories = [...new Set(visibleProducts.map((product) => product.category))];
  for (const category of categories) {
    await page.getByRole("button", { name: category, exact: true }).click();
    const expected = visibleProducts.filter((product) => product.category === category).length;
    await expect(page.locator("#grid .card")).toHaveCount(expected);
  }
  await page.getByRole("button", { name: "Todos", exact: true }).click();
  await expect(page.locator("#grid .card")).toHaveCount(visibleProducts.length);
});

test("chips only exist for categories that have visible products", async ({ page }) => {
  const categories = new Set(visibleProducts.map((product) => product.category));
  await expect(page.locator("#filters .chip")).toHaveCount(categories.size + 1);
});

test("every product image loads", async ({ page }) => {
  await page.locator("#grid .card img").last().scrollIntoViewIfNeeded();
  const broken = await page.evaluate(async () => {
    const images = Array.from(
      document.querySelectorAll("#grid img"),
      (node) => /** @type {HTMLImageElement} */ (node),
    );
    for (const image of images) {
      image.loading = "eager";
    }
    await Promise.all(images.map((image) => image.decode().catch(() => null)));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.src);
  });
  expect(broken).toEqual([]);
});

test("unpriced products say Consultar precio", async ({ page }) => {
  const unpriced = visibleProducts.filter((product) => !product.price).length;
  await expect(page.getByText("Consultar precio")).toHaveCount(unpriced);
});
