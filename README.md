# Wild Inscription

A real online store for custom 3D prints, built as a static site that a non-programmer can update from a web form and that sends orders through WhatsApp.

**Live site:** <https://wilddobb11.github.io/wild-inscription/> (pre-launch address; a custom domain will replace it at launch). Customer-facing text is in Spanish and prices are in Colombian pesos (COP).

## Screenshots

| Home | Gallery |
|---|---|
| ![Home page](docs/screenshots/home.png) | ![Product gallery](docs/screenshots/gallery.png) |

| Cart | Mobile (390 px) |
|---|---|
| ![Cart with items](docs/screenshots/cart.png) | ![Mobile view](docs/screenshots/mobile.png) |

## Features

- **Gallery:** category filters, product cards with weight and print time, and a lightbox for multi-photo products with keyboard focus handling.
- **Cart:** quantity limits, a running estimated total recomputed from the catalog, and support for pieces without a price ("a cotizar").
- **WhatsApp checkout:** the cart becomes a pre-written message and opens `wa.me`. There is no backend and no payment handling; price and delivery are confirmed in the chat.
- **No-code catalog editing:** the owner's editor adds, reorders and hides products from a web form ([Pages CMS](https://pagescms.org)). Every save is checked and published automatically. See the Spanish [editor guide](docs/editor-guide.md).
- **Photo privacy cleanup:** uploaded photos are auto-oriented, stripped of all metadata (including GPS location) and resized in CI before they are published.

## Architecture

```
 Browser                                   Editing and publishing
 -------                                   ----------------------
 index.html
   └─ js/main.js ── fetch ──▶ data/*.json ◀── Pages CMS (web form for the editor)
        ├─ catalog, cart, order-message,           │ commits to main
        │  format, social, dom                     ▼
        └─ ui/gallery, lightbox,               GitHub repository
           cart-view, contact                      │ push
                                                   ▼
                                       GitHub Actions
                                         1. clean photos (strip metadata, resize)
                                         2. check (lint, format, types, tests, data)
                                         3. build (drops hidden products and tooling)
                                                   │
                                                   ▼
                                             GitHub Pages
```

If any check fails, nothing is deployed and the workflow opens a GitHub issue ("La página no se publicó") that quotes the Spanish error messages.

## Key decisions and trade-offs

The full reasoning, including the alternatives that were rejected, is in the [design spec](docs/superpowers/specs/2026-11-30-catalog-cms-design.md).

- **No framework.** The site is a few hundred lines of plain ES modules with zero runtime dependencies. A framework would add a build step and a supply chain for no gain at this size. The cost: rendering is hand-written, so the DOM helper and the tests carry more weight. Rebuilding with a static site generator (for per-product pages) is deferred until the store is selling.
- **WhatsApp checkout.** Customers in the target market already talk to small shops on WhatsApp, and it identifies the customer for free. It removes the name/email/phone form and its validation, the honeypot and the cooldown, because the page no longer sends anything to a server. Trade-off: no online payment and no order records beyond the chat.
- **JSON files instead of a database.** `data/products.json` and `data/settings.json` are versioned with the code, diffable and free to host. Trade-off: no queries and a public catalog, which is fine because hiding a product is only about the gallery.
- **A git-based CMS.** Pages CMS gives the editor a form with constrained fields (category list, numeric price, photo upload) while the data stays in git. Alternatives considered: Google Sheets synced by a job (fragile photos, errors found late) and a hosted store builder (monthly cost, discards the design, strict about replicas). Trade-off: saves commit straight to `main`, so a broken save blocks later deploys until it is fixed. The check therefore reports problems in plain Spanish and the workflow notifies the owner.
- **Strict CSP.** The page allows only its own scripts, styles, images and one `connect-src 'self'` for the JSON fetch. The DOM is built without `innerHTML`, and totals are always computed from the catalog, never read from the page. Static hosting cannot set real security headers, so the policy lives in a `<meta>` tag.
- **Hosting phases.** The pre-launch runs on GitHub Pages, whose terms discourage primarily commercial sites. The owner accepts that for a short period. At launch, hosting moves to Cloudflare Pages with the custom domain at the same time, so the address changes only once more; only the deploy step changes.
- **Tooling.** ESLint, Prettier and JSDoc types checked by `tsc` (without converting to TypeScript) are dev-only and block deploys when they fail.

## Run and test

Requires Node 22 or newer.

```bash
npm ci
npm run check    # lint, format check, type check, tests and data validation
npm run serve    # preview at http://localhost:8000/
npm run build    # writes the deployable copy to _site/
```

The site loads its data with `fetch`, so it does not work from `file://`; use `npm run serve`.

## Project structure

- `index.html`, `style.css`: the page and its styles.
- `js/`: ES modules, one responsibility per file (`js/ui/` holds the DOM views).
- `data/`: `products.json` and `settings.json`, edited through Pages CMS.
- `img/`: product photos (cleaned in CI).
- `assets/`: logo, favicons and social preview image; `assets/icons/` has the social icons.
- `scripts/`: data validation, site build, dev server and the photo cleanup script.
- `tests/`: Node test runner tests.
- `.github/workflows/`: the check, build and deploy pipeline.
- `.pages.yml`: the Pages CMS configuration.
- `docs/`: the Spanish editor guide, screenshots, and design specs and plans in `docs/superpowers/`.

## AI-assisted development

This project was built with [Claude Code](https://claude.com/claude-code). The owner made the product decisions; the design questions, alternatives, approved decisions and implementation plan are documented in [`docs/superpowers/`](docs/superpowers/). The goal is that every part can be explained, not only that it works.

## License

The source code is MIT licensed. The photos (including `docs/screenshots/`), the catalog content in `data/*.json`, the logo, brand assets and the "Wild Inscription" name are not covered and remain all rights reserved. See [LICENSE](LICENSE).
