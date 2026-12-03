import { buildElement } from "../dom.js";
import { formatCOP } from "../format.js";

/** @typedef {import("../catalog.js").Product} Product */

const ALL_CATEGORIES = "Todos";

/**
 * Builds the secondary line of a card: weight and print time.
 * @param {Product} product
 * @returns {string}
 */
function describeMeta(product) {
  const parts = [];
  if (product.weight) {
    parts.push(product.weight);
  }
  if (product.time) {
    parts.push(`${product.time} h`);
  }
  return parts.join(" · ");
}

/**
 * Builds one product card.
 * @param {Product} product
 * @param {(productId: string) => void} onAdd
 * @param {(product: Product) => void} onOpen
 * @returns {HTMLElement}
 */
function buildCard(product, onAdd, onOpen) {
  const photoCount = product.images.length;
  // WCAG 2.5.3: the accessible name must contain the visible badge text ("N fotos").
  const thumbLabel =
    photoCount > 1
      ? `Ver fotos de ${product.name}, ${photoCount} fotos`
      : `Ver fotos de ${product.name}`;
  const thumbnail = buildElement(
    "button",
    {
      class: "thumb",
      type: "button",
      "aria-label": thumbLabel,
      onclick: () => onOpen(product),
    },
    buildElement("img", { src: product.images[0], alt: product.name, loading: "lazy" }),
    photoCount > 1 && buildElement("span", { class: "badge", text: `${photoCount} fotos` }),
  );
  const meta = describeMeta(product);
  const priceText = product.price === null ? "Consultar precio" : formatCOP(product.price);
  const info = buildElement(
    "div",
    { class: "info" },
    buildElement("h3", { text: product.name }),
    meta && buildElement("span", { class: "meta", text: meta }),
    buildElement("span", { class: "price", text: priceText }),
    buildElement("button", {
      class: "btn small",
      type: "button",
      text: "Agregar al pedido",
      onclick: () => onAdd(product.id),
    }),
  );
  return buildElement("article", { class: "card" }, thumbnail, info);
}

/**
 * Renders the category filter chips and the product grid.
 * @param {{
 *   products: readonly Product[],
 *   filtersEl: HTMLElement,
 *   gridEl: HTMLElement,
 *   onAdd: (productId: string) => void,
 *   onOpen: (product: Product) => void
 * }} options
 * @returns {void}
 */
export function renderGallery({ products, filtersEl, gridEl, onAdd, onOpen }) {
  const categories = [ALL_CATEGORIES, ...new Set(products.map((product) => product.category))];
  let activeCategory = ALL_CATEGORIES;

  function renderFilters() {
    filtersEl.replaceChildren();
    for (const category of categories) {
      filtersEl.append(
        buildElement("button", {
          class: "chip",
          type: "button",
          text: category,
          "aria-pressed": String(category === activeCategory),
          onclick: () => {
            activeCategory = category;
            renderFilters();
            renderGrid();
          },
        }),
      );
    }
  }

  function renderGrid() {
    gridEl.replaceChildren();
    for (const product of products) {
      if (activeCategory === ALL_CATEGORIES || product.category === activeCategory) {
        gridEl.append(buildCard(product, onAdd, onOpen));
      }
    }
  }

  renderFilters();
  renderGrid();
}
