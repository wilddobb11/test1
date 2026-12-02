# CLAUDE.md

Guidance for Claude Code (claude.ai/code) in this repository.

## Project

Website for **Wild Inscription**, a real 3D-printing store. Customer-facing text is Spanish and prices are integer COP. Repo: `wilddobb11/wild-inscription`, published at `https://wilddobb11.github.io/wild-inscription/` (pre-launch; a custom domain and a move to Cloudflare Pages are planned). Code, comments, commits and developer docs are English; customer copy, Pages CMS labels and `docs/editor-guide.md` are Spanish. Design rationale is in `docs/superpowers/specs/`. Current status, pending work and setup on a new machine: `docs/project-status.md`.

## Commands

- `npm ci` once, then `npm run check` (lint, format:check, typecheck, test, validate). Run it after any change.
- `npm run serve`: preview at http://localhost:8000/ (the owner's machine has no Python). The site fetches JSON, so `file://` does not work.
- `npm run build`: writes `_site/`, dropping hidden products and tooling files. `npm run format` fixes formatting.

## Architecture

- `index.html` loads one ES module, `js/main.js`, which fetches `data/products.json` and `data/settings.json` and wires `js/ui/{gallery,lightbox,cart-view,contact}.js`. Logic modules: `catalog.js`, `cart.js`, `order-message.js`, `format.js`, `social.js`, `dom.js`. Node scripts and tests import the same modules (the category list lives only in `js/catalog.js`).
- Product ids are slugs of `name`, not array position; names whose slugs collide are rejected. Renaming a product breaks nothing because the cart is not persisted. An empty, null or missing `price` means "Consultar precio" / "a cotizar". Image paths are relative with no leading `/`.
- Checkout is WhatsApp-only: cart, pre-written message, `wa.me`. No backend. The honeypot, cooldown and name/email/phone form validation were removed on purpose.
- Pages CMS edits `data/*.json` via `.pages.yml`; `data/` is in `.prettierignore` so the editor cannot trip the formatter.
- Workflow `.github/workflows/deploy.yml`: clean photos (`scripts/clean-images.sh`, commits back), `npm run check`, build, deploy to Pages. Lint, format and type errors block deploys like data errors. On failure it opens the issue "La página no se publicó".
- Code style: Prettier (`printWidth` 100), ESLint with `id-length` min 2, JSDoc types on exports checked by `tsc`. Runtime has zero dependencies; `package.json` is dev-only.

## Security invariants (see SECURITY.md)

- Build the DOM only through `buildElement()` (`js/dom.js`) or `textContent`. Never `innerHTML`.
- Totals are computed from the prepared catalog, never read from the DOM. `MAX_QTY = 50`, `NOTES_MAX = 500`; notes have control characters stripped.
- CSP `<meta>` in `index.html`: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'`. It blocks inline scripts and styles, `style=""` attributes, CDNs and external fonts. Change it deliberately if a feature needs more.
- External links use `noopener noreferrer`.

## Domain

The public URL is hardcoded in `index.html` (canonical, `og:url`, `og:image`, `twitter:image`), `sitemap.xml` and `robots.txt`. When moving to the custom domain, update all of them and add a `CNAME` file.
