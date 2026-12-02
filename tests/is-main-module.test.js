import test from "node:test";
import assert from "node:assert/strict";
import { isMainModule } from "../scripts/is-main-module.js";

const SELF = import.meta.url;
const SELF_PATH = new URL(SELF).pathname.replace(/^\/(\w:)/, "$1");

test("is false when there is no entry script (node -e, REPL)", () => {
  assert.equal(isMainModule(SELF, undefined), false);
});

test("is true when the entry script is the module itself", () => {
  assert.equal(isMainModule(SELF, decodeURIComponent(SELF_PATH)), true);
});

test("is false for another script or a missing path", () => {
  assert.equal(isMainModule(SELF, process.execPath), false);
  assert.equal(isMainModule(SELF, "no/such/file.js"), false);
});

test("ignores path case on Windows only", () => {
  const upper = decodeURIComponent(SELF_PATH).toUpperCase();
  // On Windows the upper-cased path still resolves to this file; elsewhere it does not exist.
  assert.equal(isMainModule(SELF, upper), process.platform === "win32");
});
