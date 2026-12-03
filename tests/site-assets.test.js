import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { inspectImage } from "./image-metadata.js";

const MAX_LONG_SIDE = 1600;
const MAX_IMAGE_BYTES = 400 * 1024;

const html = readFileSync("index.html", "utf8");
/** @type {{ images: string[] }[]} */
const products = JSON.parse(readFileSync("data/products.json", "utf8"));

/**
 * @param {string} pattern regular expression with one capture group
 * @returns {string[]}
 */
function collect(pattern) {
  return [...html.matchAll(new RegExp(pattern, "g"))].map((match) => match[1]);
}

test("the public URL is the same in index.html, sitemap.xml and robots.txt", () => {
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  assert.ok(canonical, "index.html needs a canonical link");
  const ogUrl = /property="og:url"\s+content="([^"]+)"/.exec(html)?.[1];
  const sitemapLoc = /<loc>([^<]+)<\/loc>/.exec(readFileSync("sitemap.xml", "utf8"))?.[1];
  const robotsSitemap = /^Sitemap: (.+)$/m.exec(readFileSync("robots.txt", "utf8"))?.[1];
  assert.equal(ogUrl, canonical);
  assert.equal(sitemapLoc, canonical);
  assert.equal(robotsSitemap, `${canonical}sitemap.xml`);
  for (const image of [/og:image"\s+content="([^"]+)"/, /twitter:image"\s+content="([^"]+)"/]) {
    const url = image.exec(html)?.[1] ?? "";
    assert.ok(url.startsWith(canonical), `${url} should live under ${canonical}`);
  }
});

test("every local file that index.html references exists", () => {
  const references = [
    ...collect('<link[^>]+href="([^"#]+)"'),
    ...collect('<script[^>]+src="([^"#]+)"'),
    ...collect('<img[^>]+src="([^"#]+)"'),
  ].filter((reference) => !reference.startsWith("http"));
  assert.ok(references.length > 0);
  for (const reference of references) {
    assert.ok(existsSync(reference), `index.html references a missing file: ${reference}`);
  }
});

test("every in-page link points to an element that exists", () => {
  const ids = new Set(collect('\\sid="([^"]+)"'));
  for (const target of collect('href="#([^"]+)"')) {
    assert.ok(ids.has(target), `href="#${target}" has no matching id`);
  }
});

test("element ids in index.html are unique", () => {
  const ids = collect('\\sid="([^"]+)"');
  assert.equal(new Set(ids).size, ids.length);
});

test("the social preview image is 1200x630", () => {
  const info = inspectImage("assets/og-image.jpg");
  assert.deepEqual([info.width, info.height], [1200, 630]);
});

test("every product photo is clean, resized and light", () => {
  const files = readdirSync("img").map((name) => `img/${name}`);
  assert.ok(files.length > 0);
  for (const file of files) {
    const info = inspectImage(file);
    assert.deepEqual(info.metadata, [], `${file} still carries ${info.metadata.join(", ")}`);
    if (info.width !== null && info.height !== null) {
      assert.ok(
        Math.max(info.width, info.height) <= MAX_LONG_SIDE,
        `${file} is ${info.width}x${info.height}; the long side must be at most ${MAX_LONG_SIDE}`,
      );
    }
    const kilobytes = Math.round(statSync(file).size / 1024);
    assert.ok(
      statSync(file).size <= MAX_IMAGE_BYTES,
      `${file} weighs ${kilobytes} KB; the budget is ${MAX_IMAGE_BYTES / 1024} KB`,
    );
  }
});

test("no photo in img/ is left unused by the catalog", () => {
  const used = new Set(
    products.flatMap((product) => product.images.map((path) => path.replace(/^\/+/, ""))),
  );
  const orphans = readdirSync("img")
    .map((name) => `img/${name}`)
    .filter((file) => !used.has(file));
  assert.deepEqual(orphans, []);
});
