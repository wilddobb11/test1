import { summarizeCart } from "./cart.js";
import { formatCOP } from "./format.js";

/** @typedef {import("./cart.js").Cart} Cart */
/** @typedef {import("./catalog.js").Product} Product */

/** Maximum length of the customer notes. */
export const NOTES_MAX = 500;

const UNPRICED_LABEL = "a cotizar";

/**
 * Removes control characters (except newlines), trims and truncates customer notes.
 * @param {string} text
 * @returns {string}
 */
export function cleanNotes(text) {
  const stripped = text.replace(/[^\P{Cc}\n]/gu, "").trim();
  const codePoints = Array.from(stripped).slice(0, NOTES_MAX);
  return codePoints.join("").trim();
}

/**
 * Builds the WhatsApp order message in Spanish.
 * @param {Cart} cart
 * @param {Map<string, Product>} productsById
 * @param {string} notes
 * @returns {string}
 */
export function buildOrderMessage(cart, productsById, notes) {
  const { total, hasQuote, lines } = summarizeCart(cart, productsById);
  const messageLines = [];

  if (lines.length === 0) {
    messageLines.push("Hola, quiero hacer un pedido en Wild Inscription.");
  } else {
    messageLines.push("Hola, quiero hacer este pedido en Wild Inscription:");
    for (const line of lines) {
      let priceLabel = UNPRICED_LABEL;
      if (line.unitPrice !== null) {
        priceLabel = formatCOP(line.unitPrice * line.quantity);
      }
      messageLines.push(`- ${line.quantity} x ${line.name} (${priceLabel})`);
    }
    if (lines.every((line) => line.unitPrice === null)) {
      messageLines.push(`Total estimado: ${UNPRICED_LABEL}`);
    } else if (hasQuote) {
      messageLines.push(`Total estimado: ${formatCOP(total)} + piezas a cotizar`);
    } else {
      messageLines.push(`Total estimado: ${formatCOP(total)}`);
    }
  }

  if (notes) {
    messageLines.push(`Notas: ${notes}`);
  }
  return messageLines.join("\n");
}

/**
 * Builds a wa.me link that opens a chat with the prefilled text.
 * @param {string} phoneDigits
 * @param {string} text
 * @returns {string}
 */
export function whatsappUrl(phoneDigits, text) {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
}
