import { buildElement } from "../dom.js";
import { MAX_QTY, summarizeCart } from "../cart.js";
import { formatCOP } from "../format.js";
import { buildOrderMessage, cleanNotes, whatsappUrl } from "../order-message.js";

/** @typedef {import("../cart.js").Cart} Cart */
/** @typedef {import("../catalog.js").Product} Product */

const EMPTY_ORDER_MESSAGE = "Agrega productos o escribe qué necesitas.";

/**
 * Creates the cart view and wires the buy button.
 * The cart stores only id to quantity; every total is recomputed from the catalog.
 * @param {{
 *   productsById: Map<string, Product>,
 *   phoneDigits: string,
 *   listEl: HTMLElement,
 *   totalEl: HTMLElement,
 *   countEl: HTMLElement,
 *   notesEl: HTMLTextAreaElement,
 *   buyBtn: HTMLButtonElement,
 *   messageEl: HTMLElement
 * }} options
 * @returns {{ add: (productId: string) => void }}
 */
export function createCartView({
  productsById,
  phoneDigits,
  listEl,
  totalEl,
  countEl,
  notesEl,
  buyBtn,
  messageEl,
}) {
  /** @type {Cart} */
  const cart = new Map();

  /**
   * @param {string} productId
   * @param {number} delta
   */
  function changeQuantity(productId, delta) {
    if (!productsById.has(productId)) {
      return;
    }
    const current = cart.get(productId) ?? 0;
    const next = Math.min(MAX_QTY, current + delta);
    if (next > 0) {
      cart.set(productId, next);
    } else {
      cart.delete(productId);
    }
    render();
  }

  function render() {
    listEl.replaceChildren();
    let itemCount = 0;
    for (const [productId, quantity] of cart) {
      const product = productsById.get(productId);
      if (!product) {
        continue;
      }
      itemCount += quantity;
      const label = product.price === null ? `${product.name} (a cotizar)` : product.name;
      listEl.append(
        buildElement(
          "li",
          {},
          buildElement("span", { class: "nm", text: label }),
          buildElement("button", {
            type: "button",
            "aria-label": "Quitar uno",
            text: "−",
            onclick: () => changeQuantity(productId, -1),
          }),
          buildElement("span", { text: String(quantity) }),
          buildElement("button", {
            type: "button",
            "aria-label": "Agregar uno",
            text: "+",
            onclick: () => changeQuantity(productId, 1),
          }),
        ),
      );
    }
    const emptyEl = document.getElementById("cartEmpty");
    if (emptyEl) {
      emptyEl.hidden = cart.size > 0;
    }
    const { total, hasQuote } = summarizeCart(cart, productsById);
    totalEl.textContent = hasQuote ? `${formatCOP(total)} + piezas a cotizar` : formatCOP(total);
    countEl.hidden = itemCount === 0;
    countEl.textContent = String(itemCount);
  }

  buyBtn.addEventListener("click", () => {
    const notes = cleanNotes(notesEl.value);
    if (cart.size === 0 && notes === "") {
      messageEl.textContent = EMPTY_ORDER_MESSAGE;
      return;
    }
    messageEl.textContent = "";
    const text = buildOrderMessage(cart, productsById, notes);
    window.open(whatsappUrl(phoneDigits, text), "_blank", "noopener,noreferrer");
  });

  render();

  return {
    add(productId) {
      changeQuantity(productId, 1);
    },
  };
}
