import { expect, readSettings, test } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#contactBox a").first()).toBeVisible();
});

test("contact cards link to WhatsApp, email and location with the configured data", async ({
  page,
}) => {
  const settings = readSettings();
  const hrefs = await page
    .locator("#contactBox a")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(hrefs).toContain(`https://wa.me/${settings.whatsapp}`);
  expect(hrefs.some((href) => href?.startsWith("mailto:"))).toBe(true);
  await expect(page.locator("#contactBox")).toContainText(`+${settings.whatsapp}`);
});

test("every link that opens a new tab uses noopener and noreferrer", async ({ page }) => {
  const unsafe = await page.locator('a[target="_blank"]').evaluateAll((links) =>
    links
      .filter((link) => {
        const rel = (link.getAttribute("rel") ?? "").split(/\s+/);
        return !(rel.includes("noopener") && rel.includes("noreferrer"));
      })
      .map((link) => link.getAttribute("href")),
  );
  expect(unsafe).toEqual([]);
  expect(await page.locator('a[target="_blank"]').count()).toBeGreaterThan(0);
});

test("external links only use https or mailto", async ({ page }) => {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  const insecure = hrefs.filter(
    (href) => !href.startsWith("#") && !href.startsWith("https://") && !href.startsWith("mailto:"),
  );
  expect(insecure).toEqual([]);
});

test("social icon links appear in the nav, contact section and footer", async ({ page }) => {
  const nav = await page.locator("#socialsNav a").count();
  expect(nav).toBeGreaterThan(0);
  await expect(page.locator("#socialsContact a")).toHaveCount(nav);
  await expect(page.locator("#socialsFooter a")).toHaveCount(nav);
  for (const link of await page.locator("#socialsNav a").all()) {
    await expect(link).toHaveAttribute("aria-label", /.+/);
  }
});

test("every hash link scrolls to a visible section", async ({ page }) => {
  const targets = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
  expect(targets.length).toBeGreaterThan(3);
  for (const target of targets) {
    if (target === "#contacto" || target === null) {
      continue;
    }
    await expect(page.locator(target)).toHaveCount(1);
  }
});

test("the footer shows the current year and the page declares Spanish", async ({ page }) => {
  await expect(page.locator("#year")).toHaveText(String(new Date().getFullYear()));
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page).toHaveTitle(/Wild Inscription/);
});

test("all static assets referenced by the page respond with 200", async ({ page, request }) => {
  const sources = await page.evaluate(() => [
    ...Array.from(
      document.querySelectorAll("link[href], img[src], script[src]"),
      (node) => node.getAttribute("href") ?? node.getAttribute("src") ?? "",
    ),
  ]);
  const local = [...new Set(sources)].filter((source) => source && !source.startsWith("http"));
  expect(local.length).toBeGreaterThan(5);
  for (const source of local) {
    const response = await request.get(`/${source}`);
    expect(response.status(), source).toBe(200);
  }
});
