import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Tells whether a module is the script Node was started with, so a file can export
 * functions for tests and still run as a command. Symlinks are resolved, and the
 * comparison ignores case on Windows, where paths are case-insensitive.
 * @param {string} moduleUrl the module's `import.meta.url`
 * @param {string | undefined} entryPath the entry script, normally `process.argv[1]`
 * @returns {boolean}
 */
export function isMainModule(moduleUrl, entryPath) {
  if (entryPath === undefined) {
    return false;
  }
  try {
    const entry = realpathSync(entryPath);
    const self = fileURLToPath(moduleUrl);
    return process.platform === "win32"
      ? entry.toLowerCase() === self.toLowerCase()
      : entry === self;
  } catch {
    return false;
  }
}
