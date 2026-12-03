import { expect, readProducts, test } from "./fixtures.js";

const ERROR_BANNER = "No pudimos cargar el catálogo";

test("shows the error banner when products.json is missing", async ({ page }) => {
  await page.route("**/data/products.json", (route) => route.fulfill({ status: 404 }));
  await page.goto("./");
  await expect(page.locator("#loadError")).toBeVisible();
  await expect(page.locator("#loadError")).toContainText(ERROR_BANNER);
});

test("shows the error banner when settings.json is missing", async ({ page }) => {
  await page.route("**/data/settings.json", (route) => route.fulfill({ status: 500 }));
  await page.goto("./");
  await expect(page.locator("#loadError")).toBeVisible();
});

test("shows the error banner on invalid JSON", async ({ page }) => {
  await page.route("**/data/products.json", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{not json" }),
  );
  await page.goto("./");
  await expect(page.locator("#loadError")).toBeVisible();
});

test("an empty catalog does not crash the page", async ({ page }) => {
  await page.route("**/data/products.json", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.goto("./");
  await expect(page.locator("#loadError")).toBeHidden();
  await expect(page.locator("#grid .card")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Comprar por WhatsApp" })).toBeVisible();
});

test("settings without socials render the contact section", async ({ page }) => {
  await page.route("**/data/settings.json", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ whatsapp: "573001112233", email: "a@b.co", city: "Cali, Colombia" }),
    }),
  );
  await page.goto("./");
  await expect(page.locator("#contactBox")).toContainText("+573001112233");
  await expect(page.locator("#contactBox")).toContainText("Cali, Colombia");
  await expect(page.locator("#socialsNav a")).toHaveCount(0);
});

test("the site still loads on a slow connection", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "network throttling uses the Chromium DevTools protocol");
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 400,
    downloadThroughput: (400 * 1024) / 8,
    uploadThroughput: (400 * 1024) / 8,
  });
  await page.goto("./", { timeout: 60_000 });
  await expect(page.locator("#grid .card").first()).toBeVisible({ timeout: 60_000 });
});

test("hostile text in the catalog is rendered as text, never as markup", async ({ page }) => {
  const [first] = readProducts();
  const payload = `<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>`;
  await page.route("**/data/products.json", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([{ ...first, name: payload, visible: true }]),
    }),
  );
  await page.goto("./");
  await expect(page.locator("#grid .card h3")).toHaveText(payload);
  await page.getByRole("button", { name: "Agregar al pedido" }).click();
  await expect(page.locator("#cartList .nm")).toHaveText(payload);
  expect(await page.evaluate(() => /** @type {any} */ (window).__pwned)).toBeUndefined();
  expect(await page.locator("#grid script, #cartList script").count()).toBe(0);
});

test("the CSP meta tag is present and blocks inline script", async ({ page }) => {
  await page.goto("./");
  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(csp).toContain("script-src 'self'");
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.__inline = 1";
    document.body.append(script);
    return /** @type {any} */ (window).__inline === 1;
  });
  expect(ran).toBe(false);
});
