import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures.js";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * @param {import("axe-core").AxeResults["violations"]} violations
 * @returns {string[]}
 */
function summarize(violations) {
  return violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help} -> ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#grid .card").first()).toBeVisible();
});

test("home page has no WCAG 2.2 AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(summarize(results.violations)).toEqual([]);
});

test("page with a filled cart has no WCAG 2.2 AA violations", async ({ page }) => {
  await page
    .locator("#grid .card")
    .first()
    .getByRole("button", { name: "Agregar al pedido" })
    .click();
  await page.locator("#orderNotes").fill("Prueba");
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(summarize(results.violations)).toEqual([]);
});

test("open lightbox has no WCAG 2.2 AA violations", async ({ page }) => {
  await page.locator("#grid .card .thumb").first().click();
  await expect(page.locator("#lightbox")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(summarize(results.violations)).toEqual([]);
});

test("best-practice rules report nothing serious", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(["best-practice"]).analyze();
  const serious = results.violations.filter((violation) =>
    ["serious", "critical"].includes(violation.impact ?? ""),
  );
  expect(summarize(serious)).toEqual([]);
});

test("a keyboard-only user can order without a mouse", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard flow is a desktop scenario");
  const add = page
    .locator("#grid .card")
    .first()
    .getByRole("button", { name: "Agregar al pedido" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#cartCount")).toHaveText("1");
  await page.locator("#orderNotes").focus();
  await page.keyboard.type("hola");
  await page.getByRole("button", { name: "Comprar por WhatsApp" }).focus();
  await page.keyboard.press("Enter");
  const opened = await page.evaluate(() => /** @type {any} */ (window).openedWindows.length);
  expect(opened).toBe(1);
});

test("every interactive element shows a visible focus indicator", async ({ page, isMobile }) => {
  test.skip(isMobile, "focus rings are a keyboard scenario");
  const missing = [];
  for (let press = 0; press < 12; press += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) {
        return null;
      }
      const style = getComputedStyle(element);
      const hasOutline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      const hasShadow = style.boxShadow !== "none";
      return {
        label: element.textContent?.trim().slice(0, 30) || element.tagName,
        visible: hasOutline || hasShadow,
      };
    });
    if (info && !info.visible) {
      missing.push(info.label);
    }
  }
  expect(missing).toEqual([]);
});
