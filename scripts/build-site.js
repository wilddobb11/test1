import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PUBLISHED_PATHS = [
  "index.html",
  "style.css",
  "robots.txt",
  "sitemap.xml",
  "js",
  "assets",
  "img",
  "data/settings.json",
];

/**
 * Builds the deployable site: copies only the published files and writes a catalog
 * without hidden products.
 * @param {string} rootDir repository root
 * @param {string} outDir output folder; it is deleted and recreated
 * @returns {{ products: number }} number of visible products published
 */
export function buildSite(rootDir, outDir) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "data"), { recursive: true });
  for (const relativePath of PUBLISHED_PATHS) {
    const source = join(rootDir, relativePath);
    if (existsSync(source)) {
      cpSync(source, join(outDir, relativePath), { recursive: true });
    }
  }
  /** @type {{ visible?: boolean }[]} */
  const products = JSON.parse(readFileSync(join(rootDir, "data/products.json"), "utf8"));
  const visibleProducts = products.filter((product) => product.visible !== false);
  writeFileSync(
    join(outDir, "data/products.json"),
    `${JSON.stringify(visibleProducts, null, 2)}\n`,
  );
  return { products: visibleProducts.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outDir = process.argv[2] ?? "_site";
  const { products } = buildSite(".", outDir);
  console.log(`Built ${outDir}: ${products} productos visibles`);
}
