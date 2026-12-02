import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isMainModule } from "./is-main-module.js";
import { CATEGORIES, normalizeImagePath, slugify } from "../js/catalog.js";
import { NETWORKS } from "../js/social.js";

const NAME_MAX_LENGTH = 80;
const IMAGE_PATH_PATTERN = /^img\/.+\.(jpe?g|png|webp)$/i;
const WHATSAPP_PATTERN = /^\d{8,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE_PATTERN = /^[A-Za-z0-9._-]{1,50}$/;

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isEmptyPrice(value) {
  return value === undefined || value === null || value === "";
}

/**
 * Validates one product and returns its error messages.
 * @param {unknown} product
 * @param {number} position zero-based index in the catalog
 * @param {(relativePath: string) => boolean} fileExists
 * @returns {string[]}
 */
function validateProduct(product, position, fileExists) {
  if (!isRecord(product)) {
    return [`Producto #${position + 1}: no es un objeto válido`];
  }
  const name = product.name;
  if (typeof name !== "string" || name.trim() === "") {
    return [`Producto #${position + 1}: falta el nombre`];
  }
  const prefix = `Producto "${name}":`;
  const messages = [];
  if (name.length > NAME_MAX_LENGTH) {
    messages.push(`${prefix} el nombre supera ${NAME_MAX_LENGTH} caracteres`);
  }
  const category = product.category;
  if (category === undefined || category === null || String(category).trim() === "") {
    messages.push(`${prefix} falta la categoría`);
  } else if (typeof category !== "string" || !CATEGORIES.includes(category)) {
    messages.push(`${prefix} categoría desconocida "${category}"`);
  }
  const price = product.price;
  if (!isEmptyPrice(price) && !(Number.isInteger(price) && /** @type {number} */ (price) > 0)) {
    messages.push(`${prefix} el precio debe ser un entero positivo o quedar vacío`);
  }
  for (const field of ["weight", "time"]) {
    const value = product[field];
    if (value !== undefined && value !== null && typeof value !== "string") {
      messages.push(`${prefix} el campo ${field} debe ser texto`);
    }
  }
  messages.push(...validateImages(prefix, product.images, fileExists));
  return messages;
}

/**
 * @param {string} prefix
 * @param {unknown} images
 * @param {(relativePath: string) => boolean} fileExists
 * @returns {string[]}
 */
function validateImages(prefix, images, fileExists) {
  if (!Array.isArray(images) || images.length === 0) {
    return [`${prefix} debe tener al menos una foto`];
  }
  const messages = [];
  for (const image of images) {
    // The CMS may write a leading slash; the site uses relative paths.
    const path = typeof image === "string" ? normalizeImagePath(image) : image;
    if (typeof path !== "string" || !IMAGE_PATH_PATTERN.test(path)) {
      messages.push(`${prefix} ruta de foto no válida "${image}" (usa img/... .jpg, .png o .webp)`);
    } else if (!fileExists(path)) {
      messages.push(`${prefix} falta la foto ${path}`);
    }
  }
  return messages;
}

/**
 * Flags products whose names produce the same slug.
 * @param {unknown[]} products
 * @returns {string[]}
 */
function findDuplicateNames(products) {
  const seenSlugs = new Set();
  const messages = [];
  for (const product of products) {
    if (!isRecord(product) || typeof product.name !== "string") {
      continue;
    }
    const slug = slugify(product.name);
    if (seenSlugs.has(slug)) {
      messages.push(`Producto "${product.name}": nombre repetido (mismo identificador "${slug}")`);
    }
    seenSlugs.add(slug);
  }
  return messages;
}

/**
 * @param {unknown} settings
 * @returns {string[]}
 */
function validateSettings(settings) {
  if (!isRecord(settings)) {
    return ["Ajustes: data/settings.json no es un objeto válido"];
  }
  const messages = [];
  if (typeof settings.whatsapp !== "string" || !WHATSAPP_PATTERN.test(settings.whatsapp)) {
    messages.push("Ajustes: el WhatsApp debe tener solo dígitos, entre 8 y 15, sin + ni espacios");
  }
  if (typeof settings.email !== "string" || !EMAIL_PATTERN.test(settings.email)) {
    messages.push("Ajustes: el correo no es válido");
  }
  if (typeof settings.city !== "string" || settings.city.trim() === "") {
    messages.push("Ajustes: falta la ciudad");
  }
  // A missing or null list is valid: an editor may delete every network.
  const socials = settings.socials ?? [];
  if (!Array.isArray(socials)) {
    messages.push("Ajustes: las redes sociales deben ser una lista");
    return messages;
  }
  /** @type {string[]} */
  const networkIds = NETWORKS.map((network) => network.id);
  for (const social of socials) {
    const network = isRecord(social) ? social.network : undefined;
    const handle = isRecord(social) ? social.handle : undefined;
    if (typeof network !== "string" || !networkIds.includes(network)) {
      messages.push(`Ajustes: red social desconocida "${network}"`);
    }
    if (typeof handle !== "string" || !HANDLE_PATTERN.test(handle)) {
      messages.push(
        `Ajustes: usuario de red social no válido "${handle}" (sin @, hasta 50 caracteres)`,
      );
    }
  }
  return messages;
}

/**
 * Validates the catalog and the settings.
 * @param {{
 *   products: unknown,
 *   settings: unknown,
 *   fileExists: (relativePath: string) => boolean
 * }} input
 * @returns {string[]} Spanish error messages; empty when the data is valid
 */
export function validateData({ products, settings, fileExists }) {
  if (!Array.isArray(products)) {
    return ["data/products.json debe ser una lista de productos"];
  }
  const messages = [];
  products.forEach((product, position) => {
    messages.push(...validateProduct(product, position, fileExists));
  });
  messages.push(...findDuplicateNames(products));
  messages.push(...validateSettings(settings));
  return messages;
}

/**
 * Reads and parses a JSON file, reporting parse failures in Spanish.
 * @param {string} rootDir
 * @param {string} relativePath
 * @returns {{ value?: unknown, error?: string }}
 */
function readJson(rootDir, relativePath) {
  try {
    return { value: JSON.parse(readFileSync(join(rootDir, relativePath), "utf8")) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { error: `${relativePath} no es un JSON válido: ${reason}` };
  }
}

/**
 * Command-line entry point: validates the data under rootDir.
 * @param {string} rootDir
 * @returns {number} process exit code
 */
function runCli(rootDir) {
  const products = readJson(rootDir, "data/products.json");
  const settings = readJson(rootDir, "data/settings.json");
  const parseErrors = [products.error, settings.error].filter(Boolean);
  if (parseErrors.length > 0) {
    console.error(parseErrors.join("\n"));
    return 1;
  }
  const messages = validateData({
    products: products.value,
    settings: settings.value,
    fileExists: (relativePath) => existsSync(join(rootDir, relativePath)),
  });
  if (messages.length > 0) {
    console.error(messages.join("\n"));
    return 1;
  }
  const count = /** @type {unknown[]} */ (products.value).length;
  console.log(`OK: ${count} productos verificados`);
  return 0;
}

if (isMainModule(import.meta.url, process.argv[1])) {
  process.exitCode = runCli(process.argv[2] ?? ".");
}
