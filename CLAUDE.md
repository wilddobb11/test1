# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Website for **Wild Inscription**, a 3D-printing store: gallery/catalog, orders, price quotes and contact. Customer-facing text is in Spanish, and prices are integer Colombian pesos (COP). The catalog is updated frequently. It is currently published on GitHub Pages (`https://wilddobb11.github.io/test1/`), and a move to a custom domain is planned.

It is a static, dependency-free site: plain HTML, CSS and JS, with no build step and no `package.json`.

## Commands

- View the site: open `index.html` in a browser (no server needed).
- Test: `node tests/catalogo.test.cjs` (the only test). It checks that the catalog is frozen, has no duplicate ids or names, uses positive-integer or `null` prices, and that every referenced `img/NN.jpg` exists. It exits with code 1 on failure. Run it after any change to `products.js` or `img/`.

## Architecture

- `index.html` loads `products.js` and then `script.js` as classic scripts that share globals (`PRODUCTS`, `CONFIG`). There are no modules.
- `products.js`: the editable catalog (`RAW_PRODUCTS`) is turned into a frozen `PRODUCTS`.
  - Ids (`p01`, `p02`, …) are assigned **from array position**, so add new products at the end to keep existing ids stable.
  - `price: null` renders as "Consultar precio" and is left out of the total.
  - `img` lists basenames in `img/`; the first one is the cover. `weight` and `time` are optional.
- The test loads `products.js` in a Node `vm` context and reads the global `PRODUCTS` constant. `products.js` must therefore not touch the DOM, and the constant must keep its name.
- `script.js` starts with an editable `CONFIG` block (WhatsApp, email, Instagram, city), which still holds placeholder values. After it, one IIFE renders the category filters, grid, lightbox, cart and contact section. There is no backend: the form builds the order message and opens `wa.me` or `mailto:`.

## Security invariants (see SECURITY.md)

- Build the DOM only through the `el()` helper or `textContent`. Never use `innerHTML`.
- The cart stores only `id → quantity`, and the total is always recomputed from `PRODUCTS`, never read from the DOM. The displayed price is only a reference (the client can tamper with it) and is confirmed before production.
- The CSP `<meta>` in `index.html` is `default-src 'none'`, with scripts, styles and images allowed only from `'self'`, and no `connect-src` or `form-action`. It blocks:
  - inline `<script>` and `<style>` blocks;
  - `style="..."` attributes;
  - external CDNs and fonts;
  - `fetch` calls.

  If a new feature needs any of these, change the CSP deliberately.
- These protections are deliberate; keep them:
  - name, email and phone validation, plus stripping of control characters;
  - the `website` honeypot field;
  - the 30-second cooldown between orders;
  - `MAX_QTY = 50`;
  - `noopener noreferrer` on external links.

## Domain

The URL `https://wilddobb11.github.io/test1/` is hardcoded in `index.html` (canonical, Open Graph and Twitter tags), `sitemap.xml` and `robots.txt`. When moving to the custom domain, update all of them and add a `CNAME` file for GitHub Pages.
