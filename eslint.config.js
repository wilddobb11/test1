import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "_site/",
      "node_modules/",
      ".superpowers/",
      "test-results/",
      "playwright-report/",
      ".lighthouseci/",
    ],
  },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: "error",
      "prefer-const": "error",
      "no-unused-expressions": "error",
      "id-length": ["error", { min: 2, exceptions: ["_", "i"] }],
      // Security invariant (SECURITY.md): the DOM is built with buildElement() or textContent.
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Use buildElement() or textContent (see SECURITY.md)." },
        { property: "outerHTML", message: "Use buildElement() or textContent (see SECURITY.md)." },
        { property: "insertAdjacentHTML", message: "Use buildElement() (see SECURITY.md)." },
      ],
      "no-eval": "error",
      "no-implied-eval": "error",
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
