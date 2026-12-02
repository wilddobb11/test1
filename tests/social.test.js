import test from "node:test";
import assert from "node:assert/strict";
import { socialUrl } from "../js/social.js";

test("socialUrl builds profile links and rejects unknown networks", () => {
  assert.equal(socialUrl("tiktok", "wild.ins"), "https://www.tiktok.com/@wild.ins");
  assert.equal(socialUrl("myspace", "x"), null);
});
