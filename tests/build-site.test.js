import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { buildSite } from "../scripts/build-site.js";

/**
 * Writes a file under rootDir, creating parent folders.
 * @param {string} rootDir
 * @param {string} relativePath
 * @param {string} content
 */
function writeFixtureFile(rootDir, relativePath, content) {
  const absolutePath = join(rootDir, relativePath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, content);
}

/**
 * Creates a fake repository with site files and tooling files.
 * @returns {{ rootDir: string, outDir: string }}
 */
function createFixtureRepository() {
  const workDir = mkdtempSync(join(tmpdir(), "build-site-"));
  const rootDir = join(workDir, "repo");
  const products = [
    { name: "Visible", category: "Figuras", price: 1000, images: ["img/a.jpg"] },
    { name: "Hidden", category: "Figuras", price: 2000, images: ["img/a.jpg"], visible: false },
  ];
  writeFixtureFile(rootDir, "index.html", "<html></html>");
  writeFixtureFile(rootDir, "style.css", "body {}");
  writeFixtureFile(rootDir, "robots.txt", "");
  writeFixtureFile(rootDir, "sitemap.xml", "");
  writeFixtureFile(rootDir, "js/main.js", "");
  writeFixtureFile(rootDir, "assets/logo.svg", "");
  writeFixtureFile(rootDir, "img/a.jpg", "jpg");
  writeFixtureFile(rootDir, "data/products.json", JSON.stringify(products));
  writeFixtureFile(rootDir, "data/settings.json", "{}");
  writeFixtureFile(rootDir, "docs/x.md", "");
  writeFixtureFile(rootDir, "CLAUDE.md", "");
  writeFixtureFile(rootDir, "package.json", "{}");
  writeFixtureFile(rootDir, "tests/t.js", "");
  writeFixtureFile(rootDir, "node_modules/m.js", "");
  return { rootDir, outDir: join(workDir, "out") };
}

test("build omits hidden products", () => {
  const { rootDir, outDir } = createFixtureRepository();
  const result = buildSite(rootDir, outDir);
  const published = JSON.parse(readFileSync(join(outDir, "data/products.json"), "utf8"));
  assert.deepEqual(result, { products: 1 });
  assert.equal(published.length, 1);
  assert.equal(published[0].name, "Visible");
});

test("build copies only site files", () => {
  const { rootDir, outDir } = createFixtureRepository();
  buildSite(rootDir, outDir);
  for (const absent of [
    "docs/x.md",
    "CLAUDE.md",
    "package.json",
    "tests/t.js",
    "node_modules/m.js",
  ]) {
    assert.equal(existsSync(join(outDir, absent)), false, `${absent} must not be published`);
  }
  for (const present of ["index.html", "js/main.js", "img/a.jpg", "data/settings.json"]) {
    assert.equal(existsSync(join(outDir, present)), true, `${present} must be published`);
  }
});

test("build refuses output folders that would delete the repository", () => {
  const { rootDir } = createFixtureRepository();
  assert.throws(() => buildSite(rootDir, rootDir), /Refusing/);
  assert.throws(() => buildSite(rootDir, dirname(rootDir)), /Refusing/);
  assert.equal(existsSync(join(rootDir, "index.html")), true);
});

test("build removes stale files from the output folder", () => {
  const { rootDir, outDir } = createFixtureRepository();
  writeFixtureFile(outDir, "stale.txt", "old");
  buildSite(rootDir, outDir);
  assert.equal(existsSync(join(outDir, "stale.txt")), false);
});
