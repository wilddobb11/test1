import { createReadStream, statSync } from "node:fs";
import http from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { isMainModule } from "./is-main-module.js";

const DEFAULT_PORT = 8000;

/** @type {Record<string, string>} */
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

/**
 * Sends a short plain-text response.
 * @param {http.ServerResponse} response
 * @param {number} status
 * @param {string} message
 */
function sendText(response, status, message) {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(message);
}

/**
 * Creates a static file server for a directory (not yet listening).
 * @param {string} rootDir directory to serve
 * @returns {http.Server}
 */
export function createStaticServer(rootDir) {
  const root = resolve(rootDir);
  return http.createServer((request, response) => {
    let requestPath;
    try {
      requestPath = decodeURIComponent((request.url ?? "/").split("?")[0]);
    } catch {
      sendText(response, 400, "Bad request");
      return;
    }
    const relativePath = requestPath === "/" ? "index.html" : `.${requestPath}`;
    const filePath = resolve(join(root, relativePath));
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      sendText(response, 403, "Forbidden");
      return;
    }
    let stats;
    try {
      stats = statSync(filePath);
    } catch {
      sendText(response, 404, "Not found");
      return;
    }
    if (!stats.isFile()) {
      sendText(response, 404, "Not found");
      return;
    }
    const contentType =
      CONTENT_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
    const stream = createReadStream(filePath);
    stream.on("error", () => {
      if (response.headersSent) {
        response.destroy();
      } else {
        sendText(response, 500, "Internal error");
      }
    });
    response.writeHead(200, { "Content-Type": contentType });
    stream.pipe(response);
  });
}

if (isMainModule(import.meta.url, process.argv[1])) {
  const rootDir = resolve(process.argv[2] ?? ".");
  const port = Number(process.env.PORT ?? DEFAULT_PORT);
  createStaticServer(rootDir).listen(port, () => {
    console.log(`Serving ${rootDir} at http://localhost:${port}/`);
  });
}
