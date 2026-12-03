import { expect, lastOpenedUrl, readProducts, readSettings, test } from "./fixtures.js";

const visibleProducts = readProducts().filter((product) => product.visible !== false);
const priced = visibleProducts.find((product) => product.price);
const unpriced = visibleProducts.find((product) => !product.price);

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} name
 */
async function addToCart(page, name) {
  const card = page
    .locator("#grid .card")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card.getByRole("button", { name: "Agregar al pedido" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#grid .card").first()).toBeVisible();
});

test("adding a product updates the badge, list and total", async ({ page }) => {
  if (!priced) {
    throw new Error("Test data needs a priced product");
  }
  await addToCart(page, priced.name);
  await addToCart(page, priced.name);
  await expect(page.locator("#cartCount")).toHaveText("2");
  await expect(page.locator("#cartList li")).toHaveCount(1);
  const expected = `$${(Number(priced.price) * 2).toLocaleString("es-CO")}`;
  await expect(page.locator("#cartTotal")).toHaveText(expected);
  await expect(page.locator("#cartEmpty")).toBeHidden();
});

test("the minus button removes the line at zero", async ({ page }) => {
  if (!priced) {
    throw new Error("Test data needs a priced product");
  }
  await addToCart(page, priced.name);
  await page.getByRole("button", { name: "Quitar uno" }).click();
  await expect(page.locator("#cartList li")).toHaveCount(0);
  await expect(page.locator("#cartCount")).toBeHidden();
  await expect(page.locator("#cartTotal")).toHaveText("$0");
  await expect(page.locator("#cartEmpty")).toBeVisible();
});

test("quantity is capped at 50", async ({ page }) => {
  if (!priced) {
    throw new Error("Test data needs a priced product");
  }
  await addToCart(page, priced.name);
  const plus = page.getByRole("button", { name: "Agregar uno" });
  for (let click = 0; click < 55; click += 1) {
    await plus.click();
  }
  await expect(page.locator("#cartList li span").nth(1)).toHaveText("50");
});

test("unpriced products show a quote label and keep the total honest", async ({ page }) => {
  if (!priced || !unpriced) {
    throw new Error("Test data needs a priced and an unpriced product");
  }
  await addToCart(page, priced.name);
  await addToCart(page, unpriced.name);
  await expect(page.locator("#cartList")).toContainText(`${unpriced.name} (a cotizar)`);
  await expect(page.locator("#cartTotal")).toContainText("+ piezas a cotizar");
});

test("empty order shows a hint and opens nothing", async ({ page }) => {
  await page.getByRole("button", { name: "Comprar por WhatsApp" }).click();
  await expect(page.locator("#orderMsg")).toHaveText("Agrega productos o escribe qué necesitas.");
  expect(await page.evaluate(() => /** @type {any} */ (window).openedWindows.length)).toBe(0);
});

test("checkout opens wa.me with the full prefilled message", async ({ page }) => {
  if (!priced) {
    throw new Error("Test data needs a priced product");
  }
  await addToCart(page, priced.name);
  await page.locator("#orderNotes").fill("Color negro\nEntrega en Bogotá 🐺");
  await page.getByRole("button", { name: "Comprar por WhatsApp" }).click();
  const url = new URL(await lastOpenedUrl(page));
  expect(url.origin + url.pathname).toBe(`https://wa.me/${readSettings().whatsapp}`);
  const text = url.searchParams.get("text") ?? "";
  expect(text).toContain("Hola, quiero hacer este pedido en Wild Inscription:");
  expect(text).toContain(`- 1 x ${priced.name} ($${Number(priced.price).toLocaleString("es-CO")})`);
  expect(text).toContain("Notas: Color negro\nEntrega en Bogotá 🐺");
});

test("notes alone are enough to start a chat", async ({ page }) => {
  await page.locator("#orderNotes").fill("Quiero algo personalizado");
  await page.getByRole("button", { name: "Comprar por WhatsApp" }).click();
  const url = new URL(await lastOpenedUrl(page));
  expect(url.searchParams.get("text")).toBe(
    "Hola, quiero hacer un pedido en Wild Inscription.\nNotas: Quiero algo personalizado",
  );
});

test("a huge cart still produces a wa.me link under 8000 characters", async ({ page }) => {
  const count = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll("#grid .card .btn.small"));
    for (const button of buttons) {
      for (let click = 0; click < 50; click += 1) {
        /** @type {HTMLElement} */ (button).click();
      }
    }
    return buttons.length;
  });
  await page.locator("#orderNotes").fill("ñ".repeat(500));
  await page.getByRole("button", { name: "Comprar por WhatsApp" }).click();
  const url = await lastOpenedUrl(page);
  console.log(`wa.me URL length with ${count} products and 500-char notes: ${url.length}`);
  expect(url.length).toBeLessThan(8000);
});
