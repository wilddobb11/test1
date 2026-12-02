/** @typedef {import("./catalog.js").Product} Product */
/** @typedef {Map<string, number>} Cart Product id to quantity. */

/** Maximum quantity of a single product in the cart. */
export const MAX_QTY = 50;

/**
 * Computes cart lines and total from the catalog. Unknown ids are ignored.
 * @param {Cart} cart
 * @param {Map<string, Product>} productsById
 * @returns {{
 *   total: number,
 *   hasQuote: boolean,
 *   lines: { name: string, quantity: number, unitPrice: number | null }[]
 * }}
 */
export function summarizeCart(cart, productsById) {
  let total = 0;
  let hasQuote = false;
  /** @type {{ name: string, quantity: number, unitPrice: number | null }[]} */
  const lines = [];
  for (const [id, quantity] of cart) {
    const product = productsById.get(id);
    if (!product) {
      continue;
    }
    lines.push({ name: product.name, quantity, unitPrice: product.price });
    if (product.price === null) {
      hasQuote = true;
    } else {
      total += product.price * quantity;
    }
  }
  return { total, hasQuote, lines };
}
