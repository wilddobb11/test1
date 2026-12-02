import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStaticServer } from "../scripts/serve.js";

/**
 * Sends a raw GET request so the path is not normalized by a URL parser.
 * @param {number} port
 * @param {string} path
 * @returns {Promise<{ status: number | undefined, contentType: string | undefined, body: string }>}
 */
function requestRaw(port, path) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: "127.0.0.1", port, path, method: "GET" }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => {
        resolve({
          status: response.statusCode,
          contentType: response.headers["content-type"],
          body,
        });
      });
    });
    request.on("error", reject);
    request.end();
  });
}

test("static server serves index, 404s missing files and blocks traversal", async () => {
  const workDir = mkdtempSync(join(tmpdir(), "serve-"));
  const siteDir = join(workDir, "site");
  mkdirSync(siteDir);
  writeFileSync(join(siteDir, "index.html"), "<html></html>");
  writeFileSync(join(workDir, "secret.json"), "SECRET-CONTENT");
  const server = createStaticServer(siteDir);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const address = /** @type {import("node:net").AddressInfo} */ (server.address());
  try {
    const index = await requestRaw(address.port, "/");
    assert.equal(index.status, 200);
    assert.match(index.contentType ?? "", /text\/html/);

    const missing = await requestRaw(address.port, "/no-such-file.txt");
    assert.equal(missing.status, 404);

    for (const traversalPath of ["/..%2fsecret.json", "/../secret.json"]) {
      const response = await requestRaw(address.port, traversalPath);
      assert.ok(
        [403, 404].includes(response.status ?? 0),
        `${traversalPath} -> ${response.status}`,
      );
      assert.ok(!response.body.includes("SECRET-CONTENT"));
    }
  } finally {
    server.close();
  }
});
