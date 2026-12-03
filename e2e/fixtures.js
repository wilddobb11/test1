import { readFileSync } from "node:fs";
import { test as base, expect } from "@playwright/test";

/** @returns {{ name: string, price?: number | null, category: string, visible?: boolean, images: string[] }[]} */
export function readProducts() {
  return JSON.parse(readFileSync("data/products.json", "utf8"));
}

/** @returns {{ whatsapp: string }} */
export function readSettings() {
  return JSON.parse(readFileSync("data/settings.json", "utf8"));
}

/**
 * Test with a page that records console errors, failed requests and window.open calls.
 * `page.problems` must stay empty in tests that call `expectNoProblems`.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = /** @type {string[]} */ ([]);
    page.on("console", (message) => {
      if (message.type() === "error") {
        problems.push(`console: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
    page.on("requestfailed", (request) => problems.push(`requestfailed: ${request.url()}`));
    await page.addInitScript(() => {
      /** @type {unknown[][]} */
      const opened = [];
      Object.defineProperty(window, "openedWindows", { value: opened });
      window.open = (...args) => {
        opened.push(args);
        return null;
      };
    });
    Object.assign(page, { problems });
    await use(page);
  },
});

export { expect };

/**
 * @param {import("@playwright/test").Page} page
 * @returns {string[]}
 */
export function problemsOf(page) {
  return /** @type {string[]} */ (/** @type {any} */ (page).problems);
}

/**
 * Returns the URL of the last window.open call.
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<string>}
 */
export function lastOpenedUrl(page) {
  return page.evaluate(() => {
    const opened = /** @type {unknown[][]} */ (/** @type {any} */ (window).openedWindows);
    return String(opened[opened.length - 1][0]);
  });
}
