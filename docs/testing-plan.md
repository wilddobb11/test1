# Testing plan

Created 2026-12-03 from a read of the whole repository. Results of each round are recorded in [testing-log.md](testing-log.md). It lists what to test, in priority order, and what is already covered. Priorities are ranked by one question: what would cost the store a sale, expose a customer, or take the site down?

Legend: **Covered** = an automated test already exists. **Gap** = nothing tests it today. Status column is updated as items are done.

## Current coverage (baseline)

`npm run check` passes: data validation, ESLint, Prettier, `tsc`, 33 unit tests.

Unit-tested: `cart.js`, `catalog.js`, `order-message.js`, `social.js`, `validate-data.js`, `build-site.js`, `serve.js`, `is-main-module.js`.

**Not tested at all:** `js/main.js`, `js/dom.js`, `js/format.js`, `js/ui/gallery.js`, `js/ui/lightbox.js`, `js/ui/cart-view.js`, `js/ui/contact.js`, `scripts/clean-images.sh`, the deploy workflow, and the page in a real browser. Every user-facing interaction lives in that untested set.

## P0: money and trust (do first)

These decide whether a customer can order. A failure here is a lost sale or a wrong order.

| # | Test | Type | Status |
|---|---|---|---|
| P0-1 | Real contact data: the WhatsApp number in `data/settings.json` is a real, reachable number (today `573000000000`, a placeholder). Open the generated `wa.me` link and confirm it lands in the store's chat. Issue #6. | Manual | Gap, launch blocker |
| P0-2 | Full purchase flow in a browser: add product, change quantity, add notes, click "Comprar por WhatsApp", check the prefilled message (items, totals, notes, accents, emoji, line breaks). | E2E | Covered (`e2e/cart.spec.js`) |
| P0-3 | Order-message size: 42 products at quantity 50 plus 500-character notes produce a very long `wa.me` URL. Find where WhatsApp Web, the Android app and iOS truncate or reject it. | Manual + E2E | URL length measured: 5,443 characters with all 41 products at quantity 50 plus 500-character notes (e2e asserts under 8,000). Real WhatsApp limits still need a manual check |
| P0-4 | Totals and prices: `formatCOP` output (`$70.000`), mixed priced and unpriced carts ("+ piezas a cotizar"), all-unpriced cart, `MAX_QTY` at 50, decrement to zero removes the line. | Unit + E2E | Partly covered (`cart`, `order-message`); `format.js` and cart-view are now Covered by e2e |
| P0-5 | Failure paths on load: `data/products.json` 404, invalid JSON, empty array `[]`. The page must show the Spanish error banner and not a blank or broken page. | E2E | Covered (`e2e/resilience.spec.js`) |
| P0-6 | Deploy pipeline safety: a bad CMS save (duplicate name, missing photo, bad price) blocks the deploy, keeps the old site and opens the issue. Verified once by hand on 2026-12-01; re-verify after any workflow change. | Manual | Verified once |
| P0-7 | Phone photo privacy: upload a real phone photo through the CMS and confirm GPS and EXIF are gone in the published file. Issue #7. | Manual | Gap |

## P1: works for every customer

The audience is mostly on phones and in Colombia, so mobile comes first.

| # | Test | Type | Status |
|---|---|---|---|
| P1-1 | Mobile layout at 320, 360, 390, 768 px. The CSS has a single breakpoint (760 px); check overflow, tap target size (at least 44 px for `+`, `-`, chips, lightbox arrows) and the cart on a small screen. | E2E + manual | Overflow and tap targets covered and fixed (chips, buttons, cart buttons and nav links were 23 to 36 px). Lightbox arrows and a visual review on real devices remain |
| P1-2 | Browsers: Chrome and Safari on Android and iOS, plus desktop Chrome, Firefox, Edge. Watch `window.open` from a click (popup blockers), `wa.me` handoff to the app, and `toLocaleString("es-CO")`. | E2E + manual | Engines covered: the whole e2e suite runs on Chromium, Firefox, WebKit (Safari) and an iPhone 14 profile. Real Safari and Android devices, popup blockers and the WhatsApp app handoff stay manual |
| P1-3 | Gallery: each category chip filters correctly, "Todos" resets, a category with no visible products disappears, the hidden prototype never renders, 42 cards perform well. | E2E | Covered (`e2e/gallery.spec.js`) |
| P1-4 | Lightbox: open, close with button, Escape and backdrop; arrow keys and buttons step through photos; one-photo products hide the arrows; Tab stays trapped; focus returns to the opener. | E2E | Covered (`e2e/lightbox.spec.js`) |
| P1-5 | Anchor navigation: the nav is `position: sticky` and there is no `scroll-margin-top`, so headings may land under the bar after clicking Galería, Pedidos or Contacto. Check on mobile. | E2E | Covered at 320, 360 and 390 px. Bug **confirmed on phones and fixed**: the nav wraps to three rows (about 141 px) but `scroll-padding-top` was 70 px |
| P1-6 | Images: no broken paths, `alt` text present, lazy loading works, no layout shift. One 795 KB PNG (`img/imagen-2026-12-01-212644344.png`) was found in the folder listing; confirm it is a real product photo and that it was resized. | Script + unit | **Fixed**: the PNG (795 KB) became `img/lampara-blanca-1.jpg` (108 KB). A unit test now enforces no metadata, long side at most 1600 px and at most 400 KB per photo |
| P1-7 | Slow and flaky network: throttle to Slow 3G, block `data/settings.json` only (the page needs both JSON files). | E2E | Covered |

## P2: accessibility, security, SEO, performance

| # | Test | Type | Status |
|---|---|---|---|
| P2-1 | Colour contrast: white text on the accent `#8b5cf6` is about 4.2:1, below the WCAG AA 4.5:1 for normal-size text (buttons `.btn`, active chips). Measure with a tool, then adjust the colour if confirmed. | E2E | **Confirmed (4.23:1) and fixed**: buttons, chips and the cart badge now use `--accent-strong` (5.7:1) |
| P2-2 | Accessibility audit with axe: labels, roles, heading order, `aria-pressed` on chips, `role="alert"` messages, lightbox dialog semantics, keyboard-only purchase flow, screen reader pass. | axe + manual | axe (WCAG 2.2 AA, three page states) and keyboard flow covered in `e2e/a11y.spec.js`; found and fixed one violation (thumbnail names lacked the visible "N fotos" text). Screen reader pass is still manual |
| P2-3 | CSP is enforced: no console violations on load or interaction; confirm nothing is silently blocked (icons, fonts, images). | E2E (console capture) | Covered |
| P2-4 | XSS regression: product names, notes and handles containing `<script>`, quotes and `javascript:` text render as plain text. Confirm `innerHTML` is never used (add an ESLint rule `no-restricted-properties`). | E2E + lint | Covered: hostile names render as text, and ESLint now bans `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `eval` |
| P2-5 | Contact rendering: bad or empty `settings.json` fields (empty socials, unknown network, long handle) do not break the page. | Unit/E2E | Covered in the validator; rendering is Gap |
| P2-6 | Lighthouse (mobile): performance, accessibility, best practices, SEO. Targets: all at or above 90. | Lighthouse CI | Covered (`lighthouserc.json`, `npm run test:lighthouse`, runs in the Quality workflow). Local scores: accessibility 100, best practices 100, SEO 100, performance 90 or more after the layout-shift fix |
| P2-7 | SEO and sharing: canonical, `og:*` and Twitter tags resolve (the image must be a public 1200x630 file), `sitemap.xml` and `robots.txt` correct, `lang="es"`. | Unit + E2E | Covered: the public URL is identical across `index.html`, sitemap and robots; the social image is 1200x630; every referenced asset exists and responds 200. Lighthouse SEO is 100 |
| P2-8 | Dependencies and secrets: `npm audit` clean (it is today), no secrets in history, Dependabot or a scheduled audit. | CLI | `npm audit --audit-level=high` runs on every pull request. Dependabot is configured (npm and GitHub Actions, weekly). A regex scan of the full git history found no tokens, keys or secrets |

## P3: maintainability and the editing flow

| # | Test | Type | Status |
|---|---|---|---|
| P3-1 | Pages CMS round trip with the real editor: add, edit, reorder, hide, delete a product; delete every social network; leave price empty. Issue #8. | Manual | Verified once for the main paths |
| P3-2 | `scripts/clean-images.sh`: idempotent (second run changes nothing), handles `.PNG`, files with spaces, EXIF-rotated photos, a transparent PNG. Runs only on Linux CI (needs ImageMagick), so test it in a container or WSL. | Script test | Covered (`tests/clean-images.test.js`): a JPEG with injected GPS EXIF is stripped, big photos shrink to 1600 px, small ones are not enlarged, spaces and uppercase extensions work, and a second run changes nothing. Skips when ImageMagick is missing; runs in the Quality workflow |
| P3-3 | Race between the "commit cleaned photos" step and a CMS save: a `git pull --rebase` conflict would fail the build. Simulate two near-simultaneous commits. | Manual | Gap |
| P3-4 | Build output: `_site/` contains no tooling, hidden products or `.pages.yml`; `data/products.json` there is filtered. | Unit | Covered |
| P3-5 | Node version drift: CI uses Node 22, this machine runs Node 26. Run `npm run check` on both. | CLI | Covered: the Quality workflow runs `npm run check` on Node 22 and 24 |
| P3-6 | Domain move (issue #9): after switching to Cloudflare and a custom domain, every hardcoded URL (canonical, `og:*`, sitemap, robots) is updated and the old address redirects or is retired. | Manual checklist | Future |

## Proposed order of work

1. **Add browser end-to-end tests with Playwright** (dev-only, no runtime dependency). It closes the biggest hole at once: P0-2, P0-4, P0-5, P1-3, P1-4, P1-7, P2-3 and the screenshots for P1-1 all run from one suite against `npm run serve`. Add the suite to `npm run check` or to a separate CI job.
2. Add unit tests for `format.js`, `dom.js` and the contact renderer (cheap, fast).
3. Run axe and Lighthouse once, fix what they report (P2-1, P2-2, P2-6, P1-5).
4. Do the manual items (P0-1, P0-3, P0-7, P1-2, P3-1) with the owner's phone and WhatsApp number.
5. Add a lint rule that bans `innerHTML` and run `npm audit` in CI.

## Findings so far

- **Confirmed and fixed:** layout shift (CLS) was 0.90 on mobile against a 0.1 limit: the social icons were added after the data loaded, which made the nav grow 22 px and pushed the whole page down. Now 0.055, guarded by an e2e test.
- **Confirmed and fixed:** gallery thumbnails with several photos had an accessible name that did not contain the visible "N fotos" badge (WCAG 2.5.3).
- **Researched:** WhatsApp documents no limit for the `text` parameter of `wa.me` links. One third-party tool claims about 1,000 characters; this is unverified, and our worst case is 5.4k. Verify by hand on real phones.

- **Confirmed and fixed:** white-on-purple contrast was 4.23:1 (needs 4.5:1).
- **Confirmed and fixed:** tap targets below 44 px on phones (chips 36 px, cards' buttons 35 px, cart buttons 28 px, nav links 23 px).
- **Confirmed and fixed:** headings were hidden under the sticky nav after anchor clicks on phones. First judged not confirmed (the test passed at 412 px on Windows); the CI run on Linux, with wider fonts, failed it.
- **Open:** confirm the real WhatsApp limit for long `wa.me` links; the largest realistic cart is 5.4k characters.
- **Open:** `img/imagen-2026-12-01-212644344.png` has an auto-generated name and is 795 KB, much larger than the other photos.

## Running the e2e suite

```bash
npm run test:e2e   # starts the static server on port 8123 and runs desktop and Pixel 7 projects
```

First time on a machine: `npx playwright install chromium`. It is not part of `npm run check` because it needs a browser download.
