import { expect, readProducts, test } from "./fixtures.js";

const visibleProducts = readProducts().filter((product) => product.visible !== false);
const multi = visibleProducts.find((product) => product.images.length > 1);
const single = visibleProducts.find((product) => product.images.length === 1);

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} name
 */
function thumbnailOf(page, name) {
  return page
    .locator("#grid .card")
    .filter({ has: page.getByRole("heading", { name, exact: true }) })
    .locator(".thumb");
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#grid .card").first()).toBeVisible();
});

test("opens, steps through photos with buttons and arrow keys, wraps around", async ({ page }) => {
  if (!multi) {
    throw new Error("Test data needs a multi-photo product");
  }
  const total = multi.images.length;
  await thumbnailOf(page, multi.name).click();
  const lightbox = page.locator("#lightbox");
  await expect(lightbox).toBeVisible();
  await expect(lightbox.locator(".lb-cap")).toHaveText(`${multi.name} (1/${total})`);
  await lightbox.locator(".next").click();
  await expect(lightbox.locator(".lb-cap")).toHaveText(`${multi.name} (2/${total})`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await lightbox.locator(".prev").click();
  await lightbox.locator(".prev").click();
  await expect(lightbox.locator(".lb-cap")).toHaveText(`${multi.name} (${total}/${total})`);
});

test("closes with Escape, the close button and the backdrop, restoring focus", async ({ page }) => {
  if (!multi) {
    throw new Error("Test data needs a multi-photo product");
  }
  const thumbnail = thumbnailOf(page, multi.name);
  const lightbox = page.locator("#lightbox");
  await thumbnail.focus();
  await page.keyboard.press("Enter");
  await expect(lightbox).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
  await expect(thumbnail).toBeFocused();

  await thumbnail.click();
  await lightbox.locator(".lb-close").click();
  await expect(lightbox).toBeHidden();

  await thumbnail.click();
  await lightbox.click({ position: { x: 5, y: 5 } });
  await expect(lightbox).toBeHidden();
});

test("single-photo products hide the arrows", async ({ page }) => {
  if (!single) {
    throw new Error("Test data needs a single-photo product");
  }
  await thumbnailOf(page, single.name).click();
  await expect(page.locator("#lightbox .next")).toBeHidden();
  await expect(page.locator("#lightbox .prev")).toBeHidden();
});

test("Tab stays trapped inside the open lightbox", async ({ page }) => {
  if (!multi) {
    throw new Error("Test data needs a multi-photo product");
  }
  await thumbnailOf(page, multi.name).click();
  for (let press = 0; press < 8; press += 1) {
    await page.keyboard.press("Tab");
    const insideLightbox = await page.evaluate(
      () => document.getElementById("lightbox")?.contains(document.activeElement) ?? false,
    );
    expect(insideLightbox).toBe(true);
  }
  for (let press = 0; press < 4; press += 1) {
    await page.keyboard.press("Shift+Tab");
    const insideLightbox = await page.evaluate(
      () => document.getElementById("lightbox")?.contains(document.activeElement) ?? false,
    );
    expect(insideLightbox).toBe(true);
  }
});
