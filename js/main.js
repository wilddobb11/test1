import { prepareCatalog } from "./catalog.js";
import { createLightbox } from "./ui/lightbox.js";
import { createCartView } from "./ui/cart-view.js";
import { renderContact } from "./ui/contact.js";
import { renderGallery } from "./ui/gallery.js";

/** @typedef {import("./catalog.js").RawProduct} RawProduct */
/** @typedef {import("./social.js").Settings} Settings */

/**
 * Fetches the catalog and settings JSON files.
 * @returns {Promise<{ products: RawProduct[], settings: Settings }>}
 */
export async function loadData() {
  const [productsResponse, settingsResponse] = await Promise.all([
    fetch("data/products.json"),
    fetch("data/settings.json"),
  ]);
  if (!productsResponse.ok || !settingsResponse.ok) {
    throw new Error("Data files could not be loaded");
  }
  return {
    products: await productsResponse.json(),
    settings: await settingsResponse.json(),
  };
}

/**
 * Finds a required element by id.
 * @template {HTMLElement} T
 * @param {string} id
 * @returns {T}
 */
function requireElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return /** @type {T} */ (element);
}

/** Anti-clickjacking: complements the CSP, since a meta CSP cannot set frame-ancestors. */
function breakOutOfFrames() {
  if (window.top === window.self) {
    return;
  }
  try {
    if (window.top) {
      window.top.location.href = window.self.location.href;
    }
  } catch {
    document.documentElement.hidden = true;
  }
}

async function start() {
  breakOutOfFrames();
  requireElement("year").textContent = String(new Date().getFullYear());
  try {
    const { products: rawProducts, settings } = await loadData();
    const products = prepareCatalog(rawProducts);
    const productsById = new Map(products.map((product) => [product.id, product]));
    const lightbox = createLightbox(requireElement("lightbox"));
    const cartView = createCartView({
      productsById,
      phoneDigits: settings.whatsapp,
      listEl: requireElement("cartList"),
      totalEl: requireElement("cartTotal"),
      countEl: requireElement("cartCount"),
      notesEl: requireElement("orderNotes"),
      buyBtn: requireElement("buyBtn"),
      messageEl: requireElement("orderMsg"),
    });
    renderGallery({
      products,
      filtersEl: requireElement("filters"),
      gridEl: requireElement("grid"),
      onAdd: (productId) => cartView.add(productId),
      onOpen: (product) => lightbox.open(product),
    });
    renderContact(settings, {
      contactEl: requireElement("contactBox"),
      socialEls: [
        requireElement("socialsNav"),
        requireElement("socialsFooter"),
        requireElement("socialsContact"),
      ],
    });
  } catch (error) {
    console.error(error);
    requireElement("loadError").hidden = false;
  }
}

start();
