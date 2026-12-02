import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { isMainModule } from "./is-main-module.js";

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
 * Refuses output folders that the build would delete: the repository itself, any of its
 * ancestors, or a filesystem root.
 * @param {string} rootDir
 * @param {string} outDir
 */
function assertSafeOutputDir(rootDir, outDir) {
  const root = resolve(rootDir);
  const out = resolve(outDir);
  const isFilesystemRoot = dirname(out) === out;
  const containsRepository = root === out || root.startsWith(out + sep);
  if (isFilesystemRoot || containsRepository) {
    throw new Error(`Refusing to build into "${out}": it would delete the repository`);
  }
}

/**
 * Builds the deployable site: copies only the published files and writes a catalog
 * without hidden products.
 * @param {string} rootDir repository root
 * @param {string} outDir output folder; it is deleted and recreated
 * @returns {{ products: number }} number of visible products published
 */
export function buildSite(rootDir, outDir) {
  assertSafeOutputDir(rootDir, outDir);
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

if (isMainModule(import.meta.url, process.argv[1])) {
  const outDir = process.argv[2] ?? "_site";
  const { products } = buildSite(".", outDir);
  console.log(`Built ${outDir}: ${products} productos visibles`);
}
