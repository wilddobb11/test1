import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "_site/",
      "node_modules/",
      ".superpowers/",
      "script.js",
      "products.js",
      "tests/catalogo.test.cjs",
    ],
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
    files: ["scripts/**", "tests/**", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
];
