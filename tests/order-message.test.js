import test from "node:test";
import assert from "node:assert/strict";
import { buildOrderMessage, cleanNotes, whatsappUrl } from "../js/order-message.js";

/**
 * @param {string} id
 * @param {string} name
 * @param {number | null} price
 * @returns {[string, import("../js/catalog.js").Product]}
 */
function product(id, name, price) {
  return [id, { id, name, category: "Figuras", price, images: [] }];
}

const productsById = new Map([
  product("katana", "Katana morada", 42000),
  product("gatitos", "Llavero gatitos", 6000),
  product("wow", "Espada WoW", null),
]);

test("buildOrderMessage matches the spec example", () => {
  const cart = new Map([
    ["katana", 1],
    ["gatitos", 3],
    ["wow", 1],
  ]);
  const expected = [
    "Hola, quiero hacer este pedido en Wild Inscription:",
    "- 1 x Katana morada ($42.000)",
    "- 3 x Llavero gatitos ($18.000)",
    "- 1 x Espada WoW (a cotizar)",
    "Total estimado: $60.000 + piezas a cotizar",
    "Notas: la katana en negro mate",
  ].join("\n");
  assert.equal(buildOrderMessage(cart, productsById, "la katana en negro mate"), expected);
});

test("buildOrderMessage edge cases", () => {
  const unpricedOnly = buildOrderMessage(new Map([["wow", 2]]), productsById, "");
  assert.ok(unpricedOnly.endsWith("Total estimado: a cotizar"));
  assert.ok(!unpricedOnly.includes("Notas:"));

  assert.equal(
    buildOrderMessage(new Map(), productsById, "hola"),
    "Hola, quiero hacer un pedido en Wild Inscription.\nNotas: hola",
  );

  const pricedOnly = buildOrderMessage(new Map([["katana", 1]]), productsById, "");
  assert.ok(pricedOnly.endsWith("Total estimado: $42.000"));
});

test("whatsappUrl round-trips special characters", () => {
  const text = 'Ñandú & #1? "comillas" 🐉\nlínea 2';
  const url = whatsappUrl("573001234567", text);
  const prefix = "https://wa.me/573001234567?text=";
  assert.ok(url.startsWith(prefix));
  assert.equal(decodeURIComponent(url.slice(prefix.length)), text);
});

test("cleanNotes strips control chars and truncates", () => {
  assert.equal(cleanNotes("a\u0007b\nc  "), "ab\nc");
  assert.equal(cleanNotes("x".repeat(600)).length, 500);
});

test("cleanNotes never splits an emoji at the limit", () => {
  const notes = cleanNotes("x".repeat(499) + "🐉🐉");
  assert.ok(Array.from(notes).length <= 500);
  assert.doesNotThrow(() => whatsappUrl("573001234567", notes));
  assert.equal(cleanNotes("x".repeat(498) + "  y"), "x".repeat(498));
});
