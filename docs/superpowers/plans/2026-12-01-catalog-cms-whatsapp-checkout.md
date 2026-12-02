# Catalog CMS, WhatsApp Checkout and Code Quality Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pre-launch the Wild Inscription store on GitHub Pages as a portfolio-grade codebase. The catalog and contact data live in JSON edited through Pages CMS, checkout is WhatsApp-only, and the code is modular ES modules guarded by ESLint, Prettier, TypeScript type checks and tests in CI.

**Architecture:**
- **Browser:** static and dependency-free. `index.html` loads one ES module (`js/main.js`), which fetches `data/products.json` and `data/settings.json` and wires up small, single-responsibility modules. The pure logic is unit-tested with `node:test`.
- **Publishing:** a GitHub Actions workflow on `main`:
  1. cleans photos with ImageMagick;
  2. runs `npm run check` (lint, format check, types, tests, data validation);
  3. builds `_site/` without hidden products or tooling files;
  4. deploys it, opening a GitHub issue on failure.

  The deploy step is the only host-specific part, so moving to Cloudflare later is a small change.

**Tech Stack:** HTML/CSS/vanilla JS (ES modules), Node 22+, dev-only npm packages (`eslint`, `@eslint/js`, `globals`, `prettier`, `typescript`, `@types/node`), ImageMagick on the CI runner, GitHub Actions + GitHub Pages, Pages CMS.

**Spec:** `docs/superpowers/specs/2026-11-30-catalog-cms-design.md` (including *Code quality, portfolio and hosting phases*)

## Global Constraints

- **Language:**
  - code, identifiers, comments, commit messages, README and developer docs: English;
  - customer-facing copy, Pages CMS labels and `docs/editor-guide.md`: Spanish.
- **Dependencies:** zero at runtime, with no CDNs and nothing in the published site from npm. `package.json` is dev-only: `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }`. The lockfile is committed.
- **CSP**, exactly: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'`.
- **DOM:** built only through `buildElement()` (in `js/dom.js`) or `textContent`. Never use `innerHTML`.
- **Totals:** always computed from the prepared catalog, never from the DOM.
- **Limits:** `MAX_QTY = 50` and `NOTES_MAX = 500`.
- **Code style**, enforced by tooling:
  - Prettier defaults, with `printWidth: 100`;
  - ESLint recommended, plus `eqeqeq`, `prefer-const`, `no-unused-expressions`, and `id-length: ["error", { min: 2, exceptions: ["_", "i"] }]`;
  - JSDoc types on every export, checked by `tsc` with `checkJs`, `strict` and `noEmit`.
- **Prices:** integer COP. An empty, null or missing price means "Consultar precio" on cards and "a cotizar" in the cart and message.
- **Product fields:**
  - `name`: string, required, ≤ 80 characters;
  - `category`: one of the categories below;
  - `price`: positive integer or empty;
  - `weight`: string, optional;
  - `time`: string, optional;
  - `images`: non-empty list of `img/…` paths ending in `.jpg`, `.jpeg`, `.png` or `.webp`;
  - `visible`: boolean, default true.
- **Categories**, verbatim and in this order: `Cosplay`, `Katanas y espadas`, `Fursuit`, `Accesorios`, `Llaveros`, `Figuras`, `Hogar y escritorio`.
- **Settings fields:**
  - `whatsapp`: digits only, 8–15;
  - `email`;
  - `city`;
  - `socials`: a list of `{ network, handle }`. `network` is one of `instagram`, `tiktok`, `facebook`, `youtube`, `x`; `handle` matches `^[A-Za-z0-9._-]{1,30}$`.
- **Image cleanup:** auto-orient, strip all metadata, long side ≤ 1600 px, JPEG quality 82.
- **Paths:** relative everywhere, with no leading `/`, so the site works under any sub-path or domain.
- **Validation messages:** in Spanish, naming the product and field, e.g. `Producto "Katana morada": falta la foto img/katana-morada-1.jpg`.
- **Checkout message**, exact format:

  ```
  Hola, quiero hacer este pedido en Wild Inscription:
  - 1 x Katana morada ($42.000)
  - 3 x Llavero gatitos ($18.000)
  - 1 x Espada WoW (a cotizar)
  Total estimado: $60.000 + piezas a cotizar
  Notas: la katana en negro mate
  ```

  - A priced line shows quantity × unit price.
  - Omit `+ piezas a cotizar` when there are no unpriced items.
  - If every item is unpriced, the total line is `Total estimado: a cotizar`.
  - If the cart is empty but there are notes, the first line is `Hola, quiero hacer un pedido en Wild Inscription.` followed by the notes line.
  - Omit the `Notas:` line when the notes are empty.
- **Repo:** it is renamed to `wild-inscription`. The public URL becomes `https://wilddobb11.github.io/wild-inscription/`.
- **License:** MIT for the code. Photos (`img/`), logo and brand assets (`assets/`, except `assets/icons/`, which are CC0 Simple Icons) and the "Wild Inscription" name are all rights reserved.

## Review Focus

1. **Special characters in names and notes** (`ñ`, `é`, `&`, `#`, `?`, quotes, emoji, line breaks) must reach WhatsApp intact. Pinned in Task 2 (`whatsappUrl round-trips special characters`).
2. **Names that differ only by accents or case** produce the same slug and must be rejected, not merged in the cart. Pinned in Task 3 (`rejects names whose slugs collide`).
3. **Pages CMS can write an empty price as `""`, `null` or a missing key, and image paths with a leading `/`.** All must behave as "Consultar precio" and as valid relative paths. Pinned in Task 2 (`prepareCatalog normalizes CMS quirks`).
4. **A hidden product must not be reachable:** not in the deployed JSON, not in the gallery, not in the cart. Pinned in Task 2 (`prepareCatalog drops hidden products`) and Task 5 (`build omits hidden products`).
5. **Data that fails to load or parse** must show a Spanish error message, not a blank page. Pinned in Task 4, Step 6 (browser check with the data file renamed).

---

### Task 1: Tooling foundation

**Files:**
- Create: `package.json`, `package-lock.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `jsconfig.json`, `.editorconfig`, `.gitignore`, `.gitattributes`, `tests/smoke.test.js`

**Interfaces:**
- Produces the npm scripts every later task runs:
  - `test`: `node --test`
  - `lint`: `eslint .`
  - `format`: `prettier --write .`
  - `format:check`: `prettier --check .`
  - `typecheck`: `tsc -p jsconfig.json`
  - `validate`: `node scripts/validate-data.js`
  - `build`: `node scripts/build-site.js`
  - `check`: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run validate`

  Until Task 3 creates the validator, `check` omits `validate`. Task 3 adds it back.

- [ ] **Step 1: Create the config files**
  - **`eslint.config.js`:** a flat config with `@eslint/js` recommended plus the rules in Global Constraints. `globals.browser` applies to `js/**`, `globals.node` to `scripts/**`, `tests/**` and `eslint.config.js`. Ignore `_site/`, `node_modules/`, and the legacy `script.js` and `products.js`; Task 4 removes that last ignore when the files are deleted.
  - **`.prettierignore`:** `data/`, `_site/`, `package-lock.json`, `docs/superpowers/`, the legacy `script.js`, `products.js` and `style.css` (the ignore is removed in Task 4), and `*.md`. Markdown is kept as hand-written.
  - **`jsconfig.json`:** `checkJs`, `strict`, `noEmit`, `module`/`target` `ES2022`, `moduleResolution: "Bundler"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`, `types: ["node"]`, `include: ["js", "scripts", "tests"]`.
  - **`.editorconfig`:** UTF-8, LF, 2-space indent, final newline.
  - **`.gitignore`:** `node_modules/`, `_site/`.
  - **`.gitattributes`:** `* text=auto eol=lf`, and `*.jpg *.jpeg *.png *.webp *.ico binary`.

- [ ] **Step 2: Install the dev dependencies**

  Run: `npm install --save-dev eslint @eslint/js globals prettier typescript @types/node`
  Expected: `package-lock.json` is created, and `package.json` lists only devDependencies.

- [ ] **Step 3: Write `tests/smoke.test.js`** with one test, `test("node test runner works", () => assert.ok(true))`, so `npm test` has something to run.

- [ ] **Step 4: Normalize line endings and run the checks**

  Run: `git add --renormalize . && npm run lint && npm run format:check && npm run typecheck && npm test`
  Expected: all four exit 0. The renormalize diff contains only line-ending changes.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add dev tooling: ESLint, Prettier, TypeScript checks, node:test"
```

---

### Task 2: Core logic modules

**Files:**
- Create: `js/catalog.js`, `js/format.js`, `js/cart.js`, `js/order-message.js`, `js/social.js`
- Test: `tests/catalog.test.js`, `tests/cart.test.js`, `tests/order-message.test.js`, `tests/social.test.js`
- Delete: `tests/smoke.test.js`

**Interfaces:**
- Produces, all pure, with JSDoc types and no DOM:
  - **`js/catalog.js`:**
    - `CATEGORIES`: frozen array of the 7 strings;
    - typedefs `RawProduct` and `Product = { id: string, name: string, category: string, price: number | null, weight?: string, time?: string, images: readonly string[] }`;
    - `slugify(name: string): string`: lowercase, accents removed (NFD + strip combining marks), runs of non-alphanumerics become `-`, trimmed of `-`;
    - `normalizeImagePath(path: string): string`: strips leading `/`;
    - `prepareCatalog(rawProducts: RawProduct[]): readonly Product[]`: drops `visible === false`, normalizes price and image paths, adds `id = slugify(name)`, deep-freezes.
  - **`js/format.js`:** `formatCOP(amount: number): string`, returning `"$" + amount.toLocaleString("es-CO")`.
  - **`js/cart.js`:**
    - `MAX_QTY = 50`;
    - typedef `Cart = Map<string, number>`;
    - `summarizeCart(cart: Cart, productsById: Map<string, Product>): { total: number, hasQuote: boolean, lines: { name: string, quantity: number, unitPrice: number | null }[] }`: unknown ids are ignored.
  - **`js/order-message.js`:**
    - `NOTES_MAX = 500`;
    - `cleanNotes(text: string): string`: removes control characters except `\n`, trims, truncates to `NOTES_MAX`;
    - `buildOrderMessage(cart: Cart, productsById: Map<string, Product>, notes: string): string`: the exact format in Global Constraints;
    - `whatsappUrl(phoneDigits: string, text: string): string`, returning `https://wa.me/<digits>?text=<encodeURIComponent(text)>`.
  - **`js/social.js`:**
    - `NETWORKS`: frozen `[{ id: "instagram", label: "Instagram" }, { id: "tiktok", label: "TikTok" }, { id: "facebook", label: "Facebook" }, { id: "youtube", label: "YouTube" }, { id: "x", label: "X" }]`;
    - `socialUrl(network: string, handle: string): string | null`, with these templates (`<h>` = `encodeURIComponent(handle)`):
      - instagram → `https://instagram.com/<h>`
      - tiktok → `https://www.tiktok.com/@<h>`
      - facebook → `https://facebook.com/<h>`
      - youtube → `https://youtube.com/@<h>`
      - x → `https://x.com/<h>`
      - anything else → `null`

- [ ] **Step 1: Write the failing tests** with `node:test` and `node:assert/strict`, importing from `../js/…`:
  - `catalog.test.js`:
    - `slugify removes accents and case`: `slugify("Dragón Articulado!") === "dragon-articulado"`, and `slugify("Katana Morada") === slugify("katana morada")`.
    - `prepareCatalog normalizes CMS quirks`:
      - prices `""`, missing, `null` and `6000` become `[null, null, null, 6000]`;
      - `"/img/a.jpg"` becomes `"img/a.jpg"`;
      - the id of `"D"` is `"d"`;
      - the array, each product and each images array are frozen.
    - `prepareCatalog drops hidden products`: of `[{ name: "Shown" }, { name: "Gone", visible: false }]`, only `"Shown"` remains.
  - `cart.test.js`: `summarizeCart ignores unknown ids` (an unknown id adds no line and no total), and `summarizeCart flags unpriced items` (`hasQuote === true`, and `total` sums only priced lines).
  - `order-message.test.js`:
    - `buildOrderMessage matches the spec example`: the three products from Global Constraints, with notes `"la katana en negro mate"` → exactly the example text.
    - `buildOrderMessage edge cases`:
      - all unpriced gives `Total estimado: a cotizar`;
      - an empty cart with notes gives `Hola, quiero hacer un pedido en Wild Inscription.\nNotas: …`;
      - empty notes give no `Notas:` line.
    - `whatsappUrl round-trips special characters`: with text `"Ñandú & #1? \"comillas\" 🐉\nlínea 2"`, the URL starts with `https://wa.me/573001234567?text=`, and `decodeURIComponent` of the part after `?text=` equals the text.
    - `cleanNotes strips control chars and truncates`: `cleanNotes("a\u0007b\nc  ") === "ab\nc"`, and 600 `x` become 500.
  - `social.test.js`: `socialUrl("tiktok", "wild.ins") === "https://www.tiktok.com/@wild.ins"`, and `socialUrl("myspace", "x") === null`.

- [ ] **Step 2: Run the tests and verify they fail**

  Run: `npm test`
  Expected: FAIL with `Cannot find module` for `js/catalog.js` and the other modules.

- [ ] **Step 3: Implement the five modules** with the interfaces above, and delete `tests/smoke.test.js`.

- [ ] **Step 4: Run the checks**

  Run: `npm run lint && npm run format:check && npm run typecheck && npm test`
  Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -A js tests
git commit -m "Add catalog, cart, order message, format and social modules"
```

---

### Task 3: Data files, photo renames, and the validator

**Files:**
- Create: `data/products.json`, `data/settings.json`, `scripts/validate-data.js`
- Test: `tests/validate-data.test.js`
- Rename: all 45 files in `img/` (`git mv`)
- Delete: `products.js`, `tests/catalogo.test.js`
- Modify: `package.json` (add `validate` to `check`)

**Interfaces:**
- Consumes: `CATEGORIES` and `slugify` from `js/catalog.js`, `NETWORKS` from `js/social.js`.
- Produces:
  - `validateData({ products, settings, fileExists }: { products: unknown, settings: unknown, fileExists: (relativePath: string) => boolean }): string[]`, returning Spanish messages (an empty array means valid).
  - CLI `node scripts/validate-data.js [rootDir=.]`: prints `OK: N productos verificados` and exits 0, or one error per line and exits 1. A JSON parse error prints `data/products.json no es un JSON válido: <message>`. The CLI runs only when the file is executed directly (`import.meta.url === pathToFileURL(process.argv[1]).href`).

- [ ] **Step 1: Write the failing tests** in `tests/validate-data.test.js`:
  - `accepts a valid minimal catalog` → `[]`.
  - `rejects names whose slugs collide`: "Katana Morada" + "katana morada" → one message containing `nombre repetido`.
  - `reports a missing photo by product name`: `Producto "Katana morada": falta la foto img/katana-morada-1.jpg`.
  - `rejects bad price, unknown category, empty images, bad extension`: one message each, every one starting with `Producto "<name>":`.
  - `accepts empty, null and missing price`.
  - `validates settings`: whatsapp `"+57 300"` → a message mentioning `WhatsApp`; email without `@` → one mentioning `correo`; handle `"@wild"` and network `"myspace"` → one message each.
  - `real data is valid`: the real `data/*.json` with `fs.existsSync` → `[]`.
  - `pages config lists every category and network`: the `.pages.yml` text includes each `CATEGORIES` entry and each `NETWORKS` id. Use `{ skip: !existsSync(".pages.yml") }` until Task 7.

- [ ] **Step 2: Run the tests and verify they fail**

  Run: `npm test`
  Expected: FAIL with `Cannot find module` for `scripts/validate-data.js`.

- [ ] **Step 3: Implement `scripts/validate-data.js`.**

- [ ] **Step 4: Migrate the data** with a one-off script in the scratchpad (not committed), which loads `products.js` in a `vm` context:
  - **`data/products.json`:**
    - same order, as a 2-space-indented array;
    - fields `name, category, price, weight, time, images, visible: true`.
  - **Photo renames:** each photo becomes `img/<slugify(first product using it)>-<n>.jpg`, where `n` is its 1-based position in that product's list. Use `git mv`.
    - Photo `09` (shared by "Katana negra" and "Katana morada") becomes `img/katana-negra-1.jpg`, and both products reference it.
  - **`data/settings.json`:** `{ "whatsapp": "573000000000", "email": "contacto@wildinscription.com", "city": "Tu ciudad, País", "socials": [{ "network": "instagram", "handle": "wildinscription" }] }`.
  - Delete `products.js` and `tests/catalogo.test.js`, and add `validate` back into `check`.

- [ ] **Step 5: Run the checks**

  Run: `npm run check`
  Expected: all pass, the `.pages.yml` test is skipped, and the output includes `OK: 41 productos verificados`.

- [ ] **Step 6: Commit**

```bash
git add -A data img scripts tests products.js package.json
git commit -m "Move catalog and settings to JSON, rename photos, add data validator"
```

The site is broken until Task 4 (`script.js` still expects `PRODUCTS`). Tasks 3 and 4 ship in the same pull request.

---

### Task 4: UI modules and page markup

**Files:**
- Create: `js/dom.js`, `js/ui/gallery.js`, `js/ui/lightbox.js`, `js/ui/cart-view.js`, `js/ui/contact.js`, `js/main.js`, `assets/icons/{instagram,tiktok,facebook,youtube,x,whatsapp}.svg`
- Modify: `index.html`, `style.css`, `eslint.config.js` and `.prettierignore` (remove the legacy ignores)
- Delete: `script.js`, `vista-contacto.png`, `vista-galeria.png`, `vista-inicio.png`, `vista-pedido.png`

**Interfaces:**
- Consumes: all Task 2 modules, and the data shapes from Task 3.
- Produces:
  - `js/dom.js`: `buildElement(tag: string, props?: Record<string, unknown>, ...children: (Node | string | null | false)[]): HTMLElement`. Props: `class`, `text` (sets `textContent`), `on<event>` (adds a listener), anything else via `setAttribute`.
  - `js/ui/gallery.js`: `renderGallery({ products, filtersEl, gridEl, onAdd, onOpen }): void`. Filter chips derive from the categories present; each card has a thumbnail button (`onOpen(product)`) and an "Agregar al pedido" button (`onAdd(product.id)`). The price shows `formatCOP` or `Consultar precio`.
  - `js/ui/lightbox.js`: `createLightbox(rootEl: HTMLElement): { open(product: Product): void }`. Handles focus: on open, it stores the opener, focuses `.lb-close` and sets `role="dialog"` and `aria-modal="true"`. Tab is trapped among the lightbox buttons. On close (button, backdrop or Escape), focus returns to the opener. Arrow keys step through photos.
  - `js/ui/cart-view.js`: `createCartView({ productsById, phoneDigits, listEl, totalEl, countEl, notesEl, buyBtn, messageEl }): { add(productId: string): void }`.
    - Shows quantities capped at `MAX_QTY`, with `−` and `+` buttons.
    - The total is `formatCOP(total)` plus ` + piezas a cotizar` when `hasQuote`.
    - Buy button: if the cart is empty and the cleaned notes are empty, show `Agrega productos o escribe qué necesitas.`; otherwise `window.open(whatsappUrl(...), "_blank", "noopener,noreferrer")`.
  - `js/ui/contact.js`: `renderContact(settings, { contactEl, socialEls }): void`. Contact cards for WhatsApp (`https://wa.me/<digits>`), email (`mailto:`), city and each social network. Icon links go in each element of `socialEls`, with `target="_blank" rel="noopener noreferrer"` and `aria-label` = the network label. Unknown networks are skipped.
  - `js/main.js`: `loadData(): Promise<{ products: RawProduct[], settings: Settings }>` (fetches both JSON files), then wires everything up. On any load failure, it un-hides `#loadError` with `No pudimos cargar el catálogo. Recarga la página en unos minutos.`

- [ ] **Step 1: Update `index.html`**
  - **CSP:** the string from Global Constraints.
  - **Script:** a single `<script type="module" src="js/main.js"></script>`.
  - **Order section:**
    - subtitle: `Agrega piezas desde la galería y envíanos tu pedido por WhatsApp. Te confirmamos precio y tiempo de entrega.`;
    - the cart list and total;
    - `Precio referencial: el valor final se confirma por WhatsApp.`;
    - `<label>Notas (opcional)<textarea id="orderNotes" maxlength="500" rows="3"></textarea></label>`;
    - `<p id="orderMsg" role="alert"></p>`;
    - `<button id="buyBtn" class="btn" type="button">Comprar por WhatsApp</button>`.
  - **Removed:** the form, name/contact fields, honeypot and email button.
  - **New containers:** `#socialsNav` in the header, `#socialsFooter` in the footer, and `<p id="loadError" role="alert" hidden>` at the top of `<main>`.

- [ ] **Step 2: Add the icons.** Monochrome SVGs from Simple Icons (CC0), with a fixed fill of `#ece9f5`.

- [ ] **Step 3: Implement the UI modules and `js/main.js`, and delete `script.js`.** Restyle `style.css`:
  - merge the duplicate `.thumb` and `.brand` rules;
  - drop the form and honeypot rules;
  - add `.socials` (22 px icons, gap `.6rem`), `#orderNotes` and `#loadError`.

  Remove the legacy entries from `eslint.config.js` and `.prettierignore`, then run `npm run format`.

- [ ] **Step 4: Run the checks**

  Run: `npm run check`
  Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Split UI into ES modules, WhatsApp-only checkout, social links, lightbox focus"
```

- [ ] **Step 6: Verify in the browser.** Run `python -m http.server 8000` and open `http://localhost:8000/` in Chrome:
  - 41 cards render, the filters work, and the lightbox opens.
  - **Lightbox keyboard:** Tab stays inside, Escape closes it, and focus returns to the thumbnail.
  - "Espada WoW" shows "a cotizar", and the total gets ` + piezas a cotizar`.
  - **Buy button:** with an empty cart and notes, it shows the message and opens nothing. With items, the `wa.me` URL decodes to the exact format.
  - The Instagram icon appears in the header, the footer and contact, linking to `https://instagram.com/wildinscription`.
  - **Load error:** rename `data/products.json` and reload; the Spanish error shows instead of a blank page. Restore the file.
  - **Console:** no errors and no CSP violations.
  - **390 px width:** no horizontal scroll.

  Fix anything found, then commit again.

---

### Task 5: Deploy build

**Files:**
- Create: `scripts/build-site.js`
- Test: `tests/build-site.test.js`

**Interfaces:**
- Produces: `buildSite(rootDir: string, outDir: string): { products: number }`.
  - It copies only `index.html`, `style.css`, `robots.txt`, `sitemap.xml`, `js/`, `assets/`, `img/` and `data/settings.json`.
  - It writes `outDir/data/products.json` with `visible === false` products removed (same shape, 2-space indent).
- CLI: `node scripts/build-site.js [outDir=_site]` cleans `outDir` first and prints `Built _site: N productos visibles`.

- [ ] **Step 1: Write the failing tests** using `fs.mkdtempSync` fixtures:
  - `build omits hidden products`: 2 products, one hidden → the output JSON has 1 product, and the return value is `{ products: 1 }`.
  - `build copies only site files`: `docs/x.md`, `CLAUDE.md`, `package.json`, `tests/t.js` and `node_modules/m.js` are absent from the output; `index.html`, `js/main.js`, `img/a.jpg` and `data/settings.json` are present.

- [ ] **Step 2: Run the tests and verify they fail**

  Run: `npm test`
  Expected: FAIL with `Cannot find module` for `scripts/build-site.js`.

- [ ] **Step 3: Implement `scripts/build-site.js`** using `fs.cpSync(..., { recursive: true })`.

- [ ] **Step 4: Run the checks and the build**

  Run: `npm run check && npm run build`
  Expected: PASS, and `Built _site: 41 productos visibles`.

- [ ] **Step 5: Commit**

```bash
git add scripts/build-site.js tests/build-site.test.js
git commit -m "Add deploy build that drops hidden products and tooling files"
```

---

### Task 6: Photo cleanup and the deploy workflow

**Files:**
- Create: `scripts/clean-images.sh`, `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: the `npm run check` and `npm run build` scripts.
- Produces: `scripts/clean-images.sh [dir=img]`, which only processes files that need it:
  - A file needs cleaning when `identify -format '%[profiles]'` is non-empty, it has EXIF properties, or its width or height exceeds 1600.
  - Each such file gets `mogrify -auto-orient -strip -resize '1600x1600>' -quality 82`.
  - It prints `cleaned: <file>` per file, or `nothing to clean`. A second run changes nothing.

- [ ] **Step 1: Write `scripts/clean-images.sh`**, with `set -euo pipefail` and `nullglob`, looping over `*.jpg *.jpeg *.png *.webp`.

- [ ] **Step 2: Verify idempotence,** locally or in a throwaway CI run if ImageMagick is missing locally:
  1. Add metadata to a copy of one photo; the script prints `cleaned: …`.
  2. Run it again; it prints `nothing to clean`.
  3. Run it on the real `img/`; it prints `nothing to clean`, or a one-time resize of oversized photos, which is accepted.

- [ ] **Step 3: Write `.github/workflows/deploy.yml`**
  - **Trigger:** `on: push: branches: [main]` and `workflow_dispatch`.
  - **Concurrency:** `group: deploy`, `cancel-in-progress: false`.
  - **Permissions:** `contents: write`, `pages: write`, `id-token: write`, `issues: write`.
  - **Job `build`** on `ubuntu-latest`:
    1. Checkout.
    2. `actions/setup-node` with node 22 and `cache: npm`.
    3. `npm ci`.
    4. Install ImageMagick if missing.
    5. `bash scripts/clean-images.sh img`.
    6. If `git status --porcelain img` is non-empty: commit as `github-actions[bot]` with message `Clean uploaded photos (metadata stripped, resized)`, then `git pull --rebase && git push`.
    7. `npm run check 2>&1 | tee check.txt`, with `set -o pipefail`.
    8. `npm run build`.
    9. `actions/configure-pages`, then `actions/upload-pages-artifact` with `path: _site`.
    10. **Failure report**, last, with `if: failure()`:
        - It uses `gh` with `GH_TOKEN: ${{ github.token }}`, creating the label `deploy-failure` if it is missing.
        - It comments on the open issue with that label, or creates one titled `La página no se publicó`.
        - The body contains the run URL and the last 50 lines of `check.txt`.
  - **Job `deploy`:** `needs: build`, environment `github-pages`, `actions/deploy-pages`.

- [ ] **Step 4: Lint the workflow** with `actionlint` (`docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint`), or review it against GitHub's Pages starter workflow if Docker is unavailable.
  Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add scripts/clean-images.sh .github/workflows/deploy.yml
git commit -m "Add photo cleanup and checked GitHub Pages deploy workflow"
```

---

### Task 7: Pages CMS configuration and the editor guide

**Files:**
- Create: `.pages.yml`, `docs/editor-guide.md` (Spanish)

**Interfaces:**
- Consumes: the data shapes (Task 3), `CATEGORIES` and `NETWORKS`. The Task 3 test `pages config lists every category and network` now runs.

- [ ] **Step 1: Write `.pages.yml`**
  - **Media:** `media: { input: img, output: img, extensions: [jpg, jpeg, png, webp], rename: safe }`.
  - **Commit template:** `update: "Update {path} (Pages CMS)"`.
  - **`settings.content.merge: true`.**
  - **Content `productos`:**
    - `label: Productos`, `type: file`, `path: data/products.json`, `list: true`.
    - Fields:
      - `name` → `Nombre` (string, required);
      - `category` → `Categoría` (select over the 7 categories);
      - `price` → `Precio (COP, vacío = consultar)` (number);
      - `weight` → `Peso`;
      - `time` → `Tiempo de impresión`;
      - `images` → `Fotos` (image, `multiple: { max: 8 }`, required);
      - `visible` → `Visible en la tienda` (boolean, default true).
  - **Content `contacto`:**
    - `label: Contacto y redes`, `type: file`, `path: data/settings.json`.
    - Fields:
      - `whatsapp` → `WhatsApp (con código de país, solo números)`;
      - `email` → `Correo`;
      - `city` → `Ciudad`;
      - `socials` → `Redes sociales`: object list with `network` → `Red` (select over the `NETWORKS` ids, with their labels) and `handle` → `Usuario (sin @)`.

- [ ] **Step 2: Run the checks**

  Run: `npm run check`
  Expected: all pass, including `pages config lists every category and network`.

- [ ] **Step 3: Write `docs/editor-guide.md` in Spanish, about one page.** It covers:
  - signing in from the invitation;
  - adding, editing, reordering and deleting products;
  - hiding sold-out pieces;
  - photos from the phone, or exported as JPG from a computer;
  - turning off camera location (the git-history caveat);
  - changes appearing within about 2 minutes;
  - "si en 5 minutos no ves tu cambio, avisa al dueño".

- [ ] **Step 4: Commit**

```bash
git add .pages.yml docs/editor-guide.md
git commit -m "Add Pages CMS config and Spanish editor guide"
```

---

### Task 8: Repo rename, license, and a portfolio-grade README

**Files:**
- Create: `LICENSE`, `docs/screenshots/{home,gallery,cart,mobile}.png`
- Modify: `README.md`, `SECURITY.md`, `CLAUDE.md`, `index.html` (canonical, `og:url`, `og:image`, `twitter:image`), `sitemap.xml`, `robots.txt`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Rename the repo.** With the owner's OK (already given), run:

  ```
  gh repo rename wild-inscription -R wilddobb11/test1 --yes
  git remote set-url origin https://github.com/wilddobb11/wild-inscription.git
  ```

  Expected: `git remote -v` shows the new URL, and `gh repo view` succeeds.

- [ ] **Step 2: Update the public URLs.** Replace every `https://wilddobb11.github.io/test1/` with `https://wilddobb11.github.io/wild-inscription/`.

  Run: `grep -rn "test1" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=docs .`
  Expected: no matches.

- [ ] **Step 3: Write `LICENSE`:** the MIT text for the code (`Copyright (c) 2026 Wild Inscription`), followed by a section stating that the photos in `img/`, the logo and brand assets in `assets/` (except `assets/icons/`, Simple Icons, CC0), and the "Wild Inscription" name are not covered and are all rights reserved.

- [ ] **Step 4: Take the screenshots** with Chrome against the local server: home, gallery, cart with items, and a 390 px mobile view. Save them as PNGs in `docs/screenshots/`.

- [ ] **Step 5: Rewrite `README.md` as an English case study.** Sections:
  1. One-line pitch, and the live link.
  2. The screenshots.
  3. Features: gallery, cart, WhatsApp checkout, no-code catalog editing, photo privacy cleanup.
  4. Architecture: a short text diagram of browser modules → data JSON ← Pages CMS → GitHub → Actions (clean, check, build) → Pages.
  5. Key decisions and trade-offs, linking to the spec. Cover: no framework, why WhatsApp, JSON over a database, why a git-based CMS, CSP, and the hosting phases.
  6. Run and test: `npm ci`, `npm run check`, `python -m http.server 8000`.
  7. Project structure: one line per folder.
  8. AI-assisted development: built with Claude Code, with design and decisions documented in `docs/superpowers/`.
  9. License, pointing to `LICENSE`.

- [ ] **Step 6: Update `CLAUDE.md` and `SECURITY.md`**
  - **`CLAUDE.md`:**
    - npm commands and local preview;
    - the module layout;
    - the data files and slug ids;
    - WhatsApp-only checkout;
    - the workflow pipeline and that lint/format/type errors block deploys;
    - security invariants: `buildElement`, catalog totals, `MAX_QTY`, the CSP with `connect-src 'self'`;
    - honeypot, cooldown and form validation removed;
    - the repo's new URL.
  - **`SECURITY.md`:** the new protections, photo-metadata handling (including the git-history caveat), and the GitHub Pages terms caveat for the pre-launch.

- [ ] **Step 7: Run everything**

  Run: `npm run check && npm run build`
  Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Rename repo URLs, add MIT license with reserved content, case-study README"
```

---

### Task 9: Pull request, go-live, and end-to-end verification

- [ ] **Step 1: Open the pull request.** Rename the local branch to `feature/catalog-cms`, push it, and open a PR to `main` with the spec, the plan and the `npm run check` output in the body. The owner reviews and merges. **Do not merge it yourself.**

- [ ] **Step 2: Owner actions, requested in Spanish with exact click paths**
  1. Install the Pages CMS GitHub App on `wilddobb11/wild-inscription` only.
  2. Approve Claude switching Pages to Actions with `gh api -X PUT repos/wilddobb11/wild-inscription/pages -f build_type=workflow`. Until then, the merged site is served from the branch: it works, but hidden products are not filtered and photos are not cleaned.

- [ ] **Step 3: Verify the live pipeline**
  - The first workflow run succeeds, and `https://wilddobb11.github.io/wild-inscription/` shows 41 products, WhatsApp checkout and social icons, with no console errors.
  - **Through Pages CMS:**
    1. Change a price; the live site shows it within about 2 minutes.
    2. Upload a phone photo with location to a test product; the cleanup commit appears, and the served image has no EXIF.
    3. Hide the test product; it disappears from the site and from the live `data/products.json`.
    4. Revert all of it.
  - **Break the data on purpose:** create a duplicate name through the CMS. The run fails, the site stays on the previous version, and an issue `La página no se publicó` appears with the Spanish message. Fix it, and the next run deploys.

- [ ] **Step 4: Hand over.** Tell the owner, in Spanish, what is live, then ask for:
  - the real contact data and social handles;
  - new photos for the two katanas;
  - which prototypes to hide;
  - the editor's email, for the owner to invite.

  Append the go-live outcome to the spec's Brainstorming record.
