import test from "node:test";
import assert from "node:assert/strict";
import { prepareCatalog, slugify } from "../js/catalog.js";

test("slugify removes accents and case", () => {
  assert.equal(slugify("Dragón Articulado!"), "dragon-articulado");
  assert.equal(slugify("Katana Morada"), slugify("katana morada"));
});

test("prepareCatalog normalizes CMS quirks", () => {
  const products = prepareCatalog([
    { name: "A", category: "Figuras", price: "", images: ["/img/a.jpg"] },
    { name: "B", category: "Figuras", images: ["img/b.jpg"] },
    { name: "C", category: "Figuras", price: null, images: ["img/c.jpg"] },
    { name: "D", category: "Figuras", price: 6000, images: ["img/d.jpg"] },
  ]);
  assert.deepEqual(
    products.map((product) => product.price),
    [null, null, null, 6000],
  );
  assert.equal(products[0].images[0], "img/a.jpg");
  assert.equal(products[3].id, "d");
  assert.ok(Object.isFrozen(products));
  for (const product of products) {
    assert.ok(Object.isFrozen(product));
    assert.ok(Object.isFrozen(product.images));
  }
});

test("prepareCatalog drops hidden products", () => {
  const products = prepareCatalog([{ name: "Shown" }, { name: "Gone", visible: false }]);
  assert.deepEqual(
    products.map((product) => product.name),
    ["Shown"],
  );
});
