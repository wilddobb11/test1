import { expect, test } from "./fixtures.js";

const WIDTHS = [320, 360, 390, 768, 1280];

for (const width of WIDTHS) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await expect(page.locator("#grid .card").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("primary tap targets are at least 44px on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("./");
  await page
    .locator("#grid .card")
    .first()
    .getByRole("button", { name: "Agregar al pedido" })
    .click();
  const selectors = ["#filters .chip", "#grid .btn", "#cartList button", "#buyBtn", ".nav nav a"];
  const tooSmall = [];
  for (const selector of selectors) {
    const boxes = await page.locator(selector).evaluateAll((elements) =>
      elements.map((element) => {
        const { width, height } = element.getBoundingClientRect();
        return { width, height };
      }),
    );
    for (const box of boxes) {
      if (box.height < 44 || box.width < 44) {
        tooSmall.push(`${selector} ${Math.round(box.width)}x${Math.round(box.height)}`);
        break;
      }
    }
  }
  expect(tooSmall).toEqual([]);
});

for (const width of [320, 360, 390]) {
  test(`anchor navigation keeps the section heading below the sticky nav at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await expect(page.locator("#grid .card").first()).toBeVisible();
    for (const [link, heading] of [
      ["Galería", "#galeria h2"],
      ["Pedidos", "#pedido h2"],
      ["Contacto", "#contacto h2"],
    ]) {
      await page.locator(".nav nav").getByRole("link", { name: link }).click();
      await page.waitForTimeout(900);
      const { navBottom, headingTop } = await page.evaluate((selector) => {
        const nav = document.querySelector(".nav")?.getBoundingClientRect();
        const target = document.querySelector(selector)?.getBoundingClientRect();
        return { navBottom: nav?.bottom ?? 0, headingTop: target?.top ?? 0 };
      }, heading);
      expect(headingTop, `${link} heading hidden under nav`).toBeGreaterThanOrEqual(navBottom);
    }
  });
}

test("white text on accent buttons meets WCAG AA contrast (4.5:1)", async ({ page }) => {
  await page.goto("./");
  const ratio = await page.evaluate(() => {
    /** @param {string} color */
    const channels = (color) => (color.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    /** @param {number[]} rgb */
    const luminance = (rgb) => {
      const [red, green, blue] = rgb.map((value) => {
        const unit = value / 255;
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const button = document.querySelector(".btn");
    if (!button) {
      return 0;
    }
    const style = getComputedStyle(button);
    const background = luminance(channels(style.backgroundColor));
    const text = luminance(channels(style.color));
    const [light, dark] = background > text ? [background, text] : [text, background];
    return (light + 0.05) / (dark + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("cumulative layout shift stays under 0.1 while the data loads", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "layout-shift entries and network throttling are Chromium-only",
  );
  await page.addInitScript(() => {
    /** @type {any} */ (window).layoutShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = /** @type {any} */ (entry);
        if (!shift.hadRecentInput) {
          /** @type {any} */ (window).layoutShift += shift.value;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 200_000,
    uploadThroughput: 100_000,
  });
  await page.goto("./");
  await expect(page.locator("#grid .card").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  const shift = await page.evaluate(() => /** @type {any} */ (window).layoutShift);
  expect(shift).toBeLessThan(0.1);
});
