import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["_site/", "node_modules/", ".superpowers/", "test-results/", "playwright-report/"],
  },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: "error",
      "prefer-const": "error",
      "no-unused-expressions": "error",
      "id-length": ["error", { min: 2, exceptions: ["_", "i"] }],
    },
  },
  {
    files: ["js/**"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["scripts/**", "tests/**", "eslint.config.js", "playwright.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright specs run in Node but also contain code evaluated inside the browser page.
    files: ["e2e/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { "id-length": ["error", { min: 2, exceptions: ["_", "i", "x", "y"] }] },
  },
];
