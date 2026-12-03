import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCOP } from "../js/format.js";

test("formatCOP uses dots as thousands separators and a dollar sign", () => {
  assert.equal(formatCOP(70000), "$70.000");
  assert.equal(formatCOP(1234567), "$1.234.567");
});

test("formatCOP handles small and zero amounts", () => {
  assert.equal(formatCOP(0), "$0");
  assert.equal(formatCOP(950), "$950");
});
