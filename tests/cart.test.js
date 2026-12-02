import test from "node:test";
import assert from "node:assert/strict";
import { summarizeCart } from "../js/cart.js";

const productsById = new Map([
  ["priced", { id: "priced", name: "Priced", category: "Figuras", price: 1000, images: [] }],
  ["quote", { id: "quote", name: "Quote", category: "Figuras", price: null, images: [] }],
]);

test("summarizeCart ignores unknown ids", () => {
  const summary = summarizeCart(new Map([["ghost", 3]]), productsById);
  assert.deepEqual(summary.lines, []);
  assert.equal(summary.total, 0);
});

test("summarizeCart flags unpriced items", () => {
  const summary = summarizeCart(
    new Map([
      ["priced", 2],
      ["quote", 1],
    ]),
    productsById,
  );
  assert.equal(summary.hasQuote, true);
  assert.equal(summary.total, 2000);
  assert.equal(summary.lines.length, 2);
});
