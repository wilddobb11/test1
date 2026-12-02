import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { validateData } from "../scripts/validate-data.js";
import { CATEGORIES } from "../js/catalog.js";
import { NETWORKS } from "../js/social.js";

const VALID_SETTINGS = {
  whatsapp: "573000000000",
  email: "contacto@wildinscription.com",
  city: "Bogota, Colombia",
  socials: [{ network: "instagram", handle: "wildinscription" }],
};

/**
 * Builds a valid product, applying overrides.
 * @param {Record<string, unknown>} [overrides]
 * @returns {Record<string, unknown>}
 */
function makeProduct(overrides = {}) {
  return {
    name: "Katana morada",
    category: "Katanas y espadas",
    price: 42000,
    images: ["img/katana-morada-1.jpg"],
    visible: true,
    ...overrides,
  };
}

/**
 * Runs the validator with every photo present unless told otherwise.
 * @param {unknown[]} products
 * @param {unknown} [settings]
 * @param {(relativePath: string) => boolean} [fileExists]
 */
function run(products, settings = VALID_SETTINGS, fileExists = () => true) {
  return validateData({ products, settings, fileExists });
}

test("accepts a valid minimal catalog", () => {
  assert.deepEqual(run([makeProduct()]), []);
});

test("rejects names whose slugs collide", () => {
  const messages = run([
    makeProduct({ name: "Katana Morada" }),
    makeProduct({ name: "katana morada" }),
  ]);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /nombre repetido/);
});

test("reports a missing photo by product name", () => {
  const messages = run([makeProduct()], VALID_SETTINGS, () => false);
  assert.deepEqual(messages, ['Producto "Katana morada": falta la foto img/katana-morada-1.jpg']);
});

test("rejects bad price, unknown category, empty images, bad extension", () => {
  const cases = [
    makeProduct({ price: -5 }),
    makeProduct({ price: 10.5 }),
    makeProduct({ category: "Otra" }),
    makeProduct({ images: [] }),
    makeProduct({ images: ["img/katana.gif"] }),
  ];
  for (const product of cases) {
    const messages = run([product]);
    assert.equal(messages.length, 1, JSON.stringify(product));
    assert.ok(messages[0].startsWith('Producto "Katana morada":'), messages[0]);
  }
});

test("accepts empty, null and missing price", () => {
  const withoutPrice = makeProduct();
  delete withoutPrice.price;
  assert.deepEqual(run([makeProduct({ price: "" })]), []);
  assert.deepEqual(run([makeProduct({ price: null })]), []);
  assert.deepEqual(run([withoutPrice]), []);
});

test("validates settings", () => {
  const badWhatsapp = run([makeProduct()], { ...VALID_SETTINGS, whatsapp: "+57 300" });
  assert.equal(badWhatsapp.length, 1);
  assert.match(badWhatsapp[0], /WhatsApp/);

  const badEmail = run([makeProduct()], { ...VALID_SETTINGS, email: "sin-arroba" });
  assert.equal(badEmail.length, 1);
  assert.match(badEmail[0], /correo/);

  const badHandle = run([makeProduct()], {
    ...VALID_SETTINGS,
    socials: [{ network: "instagram", handle: "@wild" }],
  });
  assert.equal(badHandle.length, 1);

  const badNetwork = run([makeProduct()], {
    ...VALID_SETTINGS,
    socials: [{ network: "myspace", handle: "wild" }],
  });
  assert.equal(badNetwork.length, 1);
});

test("pages config lists every category and network", { skip: !existsSync(".pages.yml") }, () => {
  const pagesConfig = readFileSync(".pages.yml", "utf8");
  for (const category of CATEGORIES) {
    assert.ok(pagesConfig.includes(category), `missing category ${category}`);
  }
  for (const network of NETWORKS) {
    assert.ok(pagesConfig.includes(network.id), `missing network ${network.id}`);
  }
});

test("accepts a leading slash on image paths written by the CMS", () => {
  const present = new Set(["img/katana-morada-1.jpg"]);
  const messages = run(
    [makeProduct({ images: ["/img/katana-morada-1.jpg"] })],
    VALID_SETTINGS,
    (relativePath) => present.has(relativePath),
  );
  assert.deepEqual(messages, []);
});

test("accepts uppercase image extensions from phone cameras", () => {
  const present = new Set(["img/foto.JPG"]);
  const messages = run(
    [makeProduct({ images: ["img/foto.JPG"] })],
    VALID_SETTINGS,
    (relativePath) => present.has(relativePath),
  );
  assert.deepEqual(messages, []);
});

test("reports a missing category differently from an unknown one", () => {
  const withoutCategory = makeProduct();
  delete withoutCategory.category;
  assert.deepEqual(run([withoutCategory]), ['Producto "Katana morada": falta la categoría']);
  assert.deepEqual(run([makeProduct({ category: "  " })]), [
    'Producto "Katana morada": falta la categoría',
  ]);
  assert.deepEqual(run([makeProduct({ category: "Otra" })]), [
    'Producto "Katana morada": categoría desconocida "Otra"',
  ]);
});

test("accepts missing or null socials but rejects a non-list", () => {
  /** @type {Record<string, unknown>} */
  const withoutSocials = { ...VALID_SETTINGS };
  delete withoutSocials.socials;
  assert.deepEqual(run([makeProduct()], withoutSocials), []);
  assert.deepEqual(run([makeProduct()], { ...VALID_SETTINGS, socials: null }), []);
  const messages = run([makeProduct()], { ...VALID_SETTINGS, socials: "instagram" });
  assert.deepEqual(messages, ["Ajustes: las redes sociales deben ser una lista"]);
});

test("rejects an empty or blank city", () => {
  for (const city of ["", "   ", undefined]) {
    const messages = run([makeProduct()], { ...VALID_SETTINGS, city });
    assert.deepEqual(messages, ["Ajustes: falta la ciudad"]);
  }
});

test("accepts handles up to 50 characters and rejects longer ones", () => {
  /** @param {string} handle */
  const settingsWith = (handle) => ({ ...VALID_SETTINGS, socials: [{ network: "x", handle }] });
  assert.deepEqual(run([makeProduct()], settingsWith("a".repeat(50))), []);
  const messages = run([makeProduct()], settingsWith("a".repeat(51)));
  assert.equal(messages.length, 1);
  assert.match(messages[0], /hasta 50 caracteres/);
});
