/**
 * A product as written by the CMS. Optional fields may be missing, empty or null.
 * @typedef {{
 *   name: string,
 *   category?: string,
 *   price?: number | string | null,
 *   weight?: string,
 *   time?: string,
 *   images?: string[],
 *   visible?: boolean
 * }} RawProduct
 */

/**
 * A product ready for rendering.
 * @typedef {{
 *   id: string,
 *   name: string,
 *   category: string,
 *   price: number | null,
 *   weight?: string,
 *   time?: string,
 *   images: readonly string[]
 * }} Product
 */

/** Product categories, in display order. */
export const CATEGORIES = Object.freeze([
  "Cosplay",
  "Katanas y espadas",
  "Fursuit",
  "Accesorios",
  "Llaveros",
  "Figuras",
  "Hogar y escritorio",
]);

/**
 * Turns a name into a lowercase, accent-free, hyphen-separated identifier.
 * @param {string} name
 * @returns {string}
 */
export function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Strips leading slashes so image paths stay relative to the site root.
 * @param {string} path
 * @returns {string}
 */
export function normalizeImagePath(path) {
  return path.replace(/^\/+/, "");
}

/**
 * Converts a CMS price (number, empty string, null or missing) to a number or null.
 * @param {number | string | null | undefined} price
 * @returns {number | null}
 */
function normalizePrice(price) {
  if (price === null || price === undefined || price === "") {
    return null;
  }
  const amount = Number(price);
  if (Number.isFinite(amount)) {
    return amount;
  }
  return null;
}

/**
 * Drops hidden products, normalizes CMS quirks, assigns ids and deep-freezes the result.
 * @param {RawProduct[]} rawProducts
 * @returns {readonly Product[]}
 */
export function prepareCatalog(rawProducts) {
  const products = rawProducts
    .filter((raw) => raw.visible !== false)
    .map((raw) => {
      /** @type {Product} */
      const product = {
        id: slugify(raw.name),
        name: raw.name,
        category: raw.category ?? "",
        price: normalizePrice(raw.price),
        images: Object.freeze((raw.images ?? []).map(normalizeImagePath)),
      };
      if (raw.weight) {
        product.weight = raw.weight;
      }
      if (raw.time) {
        product.time = raw.time;
      }
      return Object.freeze(product);
    });
  return Object.freeze(products);
}
