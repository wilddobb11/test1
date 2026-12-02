# Catalog CMS and WhatsApp Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the catalog and contact data out of code into JSON files that a non-programmer edits through Pages CMS, and replace the order form with a WhatsApp-only checkout. Publishing goes through a GitHub Actions workflow that cleans photos and validates the data first.

**Architecture:**
- **Browser:** the site stays static and dependency-free. `lib.js` holds the pure logic, as a classic script that also exports itself for Node. `script.js` fetches `data/products.json` and `data/settings.json` and renders the page.
- **Publishing:** a workflow on `main` cleans images with ImageMagick, validates the data with `scripts/validate-data.js`, builds `_site/` with `scripts/build-site.js` (hidden products dropped), and deploys to GitHub Pages. On failure, it opens or comments on an issue.

**Tech Stack:** HTML/CSS/vanilla JS, Node 22+ built-ins (`node:test`, `node:assert`, `fs`) for tests and scripts with no npm packages, ImageMagick on the CI runner, GitHub Actions (`actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`), Pages CMS (`.pages.yml`).

**Spec:** `docs/superpowers/specs/2026-11-30-catalog-cms-design.md`

## Global Constraints

- **Language:**
  - code, comments, commit messages and developer docs: English;
  - customer-facing copy, Pages CMS labels and `docs/editor-guide.md`: Spanish.
- Prices are integer COP. An empty, null or missing price means "Consultar precio" on cards and "a cotizar" in the cart and message.
- **No npm dependencies:** no `package.json` and no CDNs.
- **CSP:** stays `default-src 'none'`, with `'self'` only for scripts, styles and images. Add exactly `connect-src 'self'`. Keep `form-action 'none'`, `base-uri 'none'` and `object-src 'none'`.
- **DOM:** built only through `el()` or `textContent`. Never use `innerHTML`.
- **Totals:** always computed from the frozen catalog, never from the DOM.
- **Limits:** `MAX_QTY = 50`. Notes are at most 500 characters after cleaning.
- **Product fields:**
  - `name`: string, required, ≤ 80 characters;
  - `category`: one of the 7 categories below;
  - `price`: positive integer or empty;
  - `weight`: string, optional;
  - `time`: string, optional;
  - `images`: non-empty list of paths in `img/`, `.jpg`/`.jpeg`/`.png`/`.webp`;
  - `visible`: boolean, default true.
- Categories, verbatim and in this order: `Cosplay`, `Katanas y espadas`, `Fursuit`, `Accesorios`, `Llaveros`, `Figuras`, `Hogar y escritorio`.
- **Settings fields:**
  - `whatsapp`: digits only, 8–15;
  - `email`;
  - `city`;
  - `socials`: a list of `{ network, handle }`. `network` is one of `instagram`, `tiktok`, `facebook`, `youtube`, `x`; `handle` matches `^[A-Za-z0-9._-]{1,30}$`.
- **Image cleanup:** strip all metadata; long side ≤ 1600 px; JPEG quality 82.
- **Paths:** the site is served under `/test1/` today, so all asset and image paths are relative, with no leading `/`.
- **Validation messages:** in Spanish, naming the product and the field, e.g. `Producto "Katana morada": falta la foto img/katana-morada-1.jpg`.
- **Checkout message**, exact format, one line per cart item:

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

## Review Focus

1. **Special characters in product names and notes** (`ñ`, `é`, `&`, `#`, `?`, quotes, emoji, line breaks) must reach WhatsApp intact: no truncated URL and no broken encoding. Pinned in Task 1 (`whatsappUrl round-trips special characters`).
2. **Names that differ only by accents or case** ("Katana Morada" / "katana morada", "Dragón" / "Dragon") produce the same slug and must be rejected, not silently merged in the cart. Pinned in Task 2 (`rejects names whose slugs collide`).
3. **Pages CMS can write an empty price as `""`, `null` or a missing key, and image paths with a leading `/`.** All of them must behave as "Consultar precio" and as valid relative paths. Pinned in Task 1 (`prepareCatalog normalizes CMS quirks`).
4. **A hidden product must not be reachable at all:** not in the deployed JSON, not in the gallery, and not addable to the cart. Pinned in Task 1 (`prepareCatalog drops hidden products`) and Task 4 (`build omits hidden products`).
5. **Data that fails to load or parse** (deploy race, file missing in local preview) must show a Spanish error message, not a blank page. Pinned in Task 3, Step 6 (browser check with `data/products.json` temporarily renamed).

---

### Task 1: Pure logic in `lib.js`

**Files:**
- Create: `lib.js`
- Test: `tests/lib.test.js`

**Interfaces:**
- Produces (global `WI` in the browser, `module.exports` in Node), all pure, no DOM:
  - `MAX_QTY = 50`, `NOTES_MAX = 500`
  - `slugify(name: string) -> string`: lowercase, accents removed (NFD + strip combining marks), non-alphanumerics collapsed to `-`, trimmed of `-`.
  - `normalizeImagePath(p: string) -> string`: strips leading `/`.
  - `prepareCatalog(raw: object[]) -> readonly Product[]`: drops `visible === false`; `price` becomes a positive integer or `null`; image paths normalized; adds `id = slugify(name)`; deep-frozen. `Product = { id, name, category, price: number|null, weight?, time?, images: string[] }`.
  - `formatCOP(n: number) -> string`: `"$" + n.toLocaleString("es-CO")`, giving `$42.000`.
  - `cleanNotes(s: string) -> string`: removes control characters except `\n`, trims, truncates to `NOTES_MAX`.
  - `cartSummary(cart: Map<string, number>, byId: Map<string, Product>) -> { total: number, hasQuote: boolean, lines: { name, qty, unitPrice: number|null }[] }`: ignores unknown ids.
  - `buildOrderMessage(cart, byId, notes: string) -> string`: exact format from Global Constraints.
  - `whatsappUrl(number: string, text: string) -> string`: `https://wa.me/<digits>?text=<encodeURIComponent(text)>`.
  - `socialUrl(network: string, handle: string) -> string|null`. Templates:
    - instagram → `https://instagram.com/<h>`
    - tiktok → `https://www.tiktok.com/@<h>`
    - facebook → `https://facebook.com/<h>`
    - youtube → `https://youtube.com/@<h>`
    - x → `https://x.com/<h>`
    - anything else → `null`

    `<h>` is `encodeURIComponent(handle)`.
- Module wrapper: `(function (root) { ... if (typeof module === "object" && module.exports) module.exports = WI; else root.WI = Object.freeze(WI); })(this);`

- [ ] **Step 1: Write the failing tests** in `tests/lib.test.js` using `node:test` and `node:assert/strict`, with `const WI = require("../lib.js")`:

```js
test("slugify removes accents and case", () => {
  assert.equal(WI.slugify("Dragón Articulado!"), "dragon-articulado");
  assert.equal(WI.slugify("Katana Morada"), WI.slugify("katana morada"));
});
test("prepareCatalog normalizes CMS quirks", () => {
  const p = WI.prepareCatalog([
    { name: "A", category: "Cosplay", price: "", images: ["/img/a.jpg"] },
    { name: "B", category: "Cosplay", images: ["img/b.jpg"] },
    { name: "C", category: "Cosplay", price: null, images: ["img/c.jpg"] },
    { name: "D", category: "Cosplay", price: 6000, images: ["img/d.jpg"] },
  ]);
  assert.deepEqual(p.map((x) => x.price), [null, null, null, 6000]);
  assert.equal(p[0].images[0], "img/a.jpg");
  assert.equal(p[3].id, "d");
  assert.ok(Object.isFrozen(p) && Object.isFrozen(p[0]) && Object.isFrozen(p[0].images));
});
test("prepareCatalog drops hidden products", () => {
  const p = WI.prepareCatalog([
    { name: "Shown", category: "Cosplay", images: ["img/s.jpg"] },
    { name: "Gone", category: "Cosplay", images: ["img/g.jpg"], visible: false },
  ]);
  assert.deepEqual(p.map((x) => x.name), ["Shown"]);
});
test("buildOrderMessage matches the spec example", () => {
  const p = WI.prepareCatalog([
    { name: "Katana morada", category: "Katanas y espadas", price: 42000, images: ["img/k.jpg"] },
    { name: "Llavero gatitos", category: "Llaveros", price: 6000, images: ["img/l.jpg"] },
    { name: "Espada WoW", category: "Katanas y espadas", images: ["img/e.jpg"] },
  ]);
  const byId = new Map(p.map((x) => [x.id, x]));
  const cart = new Map([["katana-morada", 1], ["llavero-gatitos", 3], ["espada-wow", 1]]);
  assert.equal(WI.buildOrderMessage(cart, byId, "la katana en negro mate"),
    "Hola, quiero hacer este pedido en Wild Inscription:\n- 1 x Katana morada ($42.000)\n- 3 x Llavero gatitos ($18.000)\n- 1 x Espada WoW (a cotizar)\nTotal estimado: $60.000 + piezas a cotizar\nNotas: la katana en negro mate");
});
test("buildOrderMessage edge cases", () => {
  // all unpriced -> "Total estimado: a cotizar"; empty cart + notes -> "Hola, quiero hacer un pedido en Wild Inscription.\nNotas: ..."; empty notes -> no Notas line
});
test("whatsappUrl round-trips special characters", () => {
  const text = "Ñandú & #1? \"comillas\" 🐉\nlínea 2";
  const url = WI.whatsappUrl("573001234567", text);
  assert.ok(url.startsWith("https://wa.me/573001234567?text="));
  assert.equal(decodeURIComponent(url.split("?text=")[1]), text);
});
test("cleanNotes strips control chars and truncates", () => {
  assert.equal(WI.cleanNotes("a\u0007b\nc  "), "ab\nc");
  assert.equal(WI.cleanNotes("x".repeat(600)).length, 500);
});
test("socialUrl templates", () => {
  assert.equal(WI.socialUrl("tiktok", "wild.ins"), "https://www.tiktok.com/@wild.ins");
  assert.equal(WI.socialUrl("myspace", "x"), null);
});
test("cartSummary ignores unknown ids", () => { /* an unknown id contributes no line and no total */ });
```

Write the bodies of the two stubbed tests with the assertions stated in their comments.

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/`
Expected: FAIL with `Cannot find module '../lib.js'`

- [ ] **Step 3: Implement `lib.js`** with the interfaces above.

- [ ] **Step 4: Run the tests and verify they pass**

Run: `node --test tests/`
Expected: all tests in `tests/lib.test.js` pass. The old `tests/catalogo.test.js` still passes.

- [ ] **Step 5: Commit**

```bash
git add lib.js tests/lib.test.js
git commit -m "Add pure order and catalog logic in lib.js"
```

---

### Task 2: Data files, photo renames, and the validator

**Files:**
- Create: `data/products.json`, `data/settings.json`, `scripts/validate-data.js`
- Test: `tests/validate-data.test.js`
- Rename: all 45 files in `img/` (`git mv`)
- Delete: `products.js`, `tests/catalogo.test.js`

**Interfaces:**
- Consumes: `WI.slugify` (Task 1).
- Produces:
  - `CATEGORIES` (the 7 strings from Global Constraints) and `NETWORKS = ["instagram","tiktok","facebook","youtube","x"]`, exported from `scripts/validate-data.js`.
  - `validateData({ products, settings, fileExists: (relPath) => boolean }) -> string[]`, returning Spanish error messages (an empty array means valid).
  - CLI: `node scripts/validate-data.js [rootDir=.]` reads `data/*.json` and checks files against `rootDir`. It prints `OK: N productos verificados` and exits 0, or prints one error per line and exits 1. A JSON parse error is reported as `data/products.json no es un JSON válido: <message>`.

- [ ] **Step 1: Write the failing tests** in `tests/validate-data.test.js`:
  - `accepts a valid minimal catalog`: one product, valid settings → `[]`.
  - `rejects names whose slugs collide`: "Katana Morada" + "katana morada" → one message containing `"katana morada"` and `nombre repetido`.
  - `reports a missing photo by product name`: `fileExists` returns false → `Producto "Katana morada": falta la foto img/katana-morada-1.jpg`.
  - `rejects bad price, unknown category, empty images, bad extension`: one message each, every one starting with `Producto "<name>":`.
  - `accepts empty, null and missing price`.
  - `validates settings`: whatsapp `"+57 300"` → message mentions `WhatsApp`; email without `@` → message mentions `correo`; handle `"@wild"` and network `"myspace"` → one message each.
  - `pages config lists every category`: `.pages.yml` text includes each `CATEGORIES` entry. Mark this one `{ skip: !fs.existsSync(".pages.yml") }` until Task 6.
  - `real data is valid`: run `validateData` on the actual `data/*.json` with `fs.existsSync` → `[]`.

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/`
Expected: FAIL with `Cannot find module '../scripts/validate-data.js'`

- [ ] **Step 3: Implement `scripts/validate-data.js`** with the interfaces above. Export via `module.exports` and run the CLI only when `require.main === module`.

- [ ] **Step 4: Migrate the data** with a one-off script kept in the scratchpad (not committed). It loads `products.js` in a `vm` context, as the old test did, and writes:
  - **`data/products.json`:**
    - same order, as a pretty-printed 2-space JSON array;
    - fields `name, category, price, weight, time, images, visible: true`;
    - `price: null` kept as `null`.
  - **Photo renames:** each photo becomes `img/<slugify(first product using it)>-<n>.jpg`, where `n` is its 1-based position in that product's list. Use `git mv` so history follows.
    - Photo `09` is shared by "Katana negra" and "Katana morada": it becomes `img/katana-negra-1.jpg`, and both products reference it.
  - **`data/settings.json`:** the current placeholders — `whatsapp: "573000000000"`, `email: "contacto@wildinscription.com"`, `city: "Tu ciudad, País"`, `socials: [{ "network": "instagram", "handle": "wildinscription" }]`.
  - Then delete `products.js` and `tests/catalogo.test.js`.

- [ ] **Step 5: Run the tests and the CLI**

Run: `node --test tests/ && node scripts/validate-data.js`
Expected: all tests pass (the `.pages.yml` test is skipped). The CLI prints `OK: 41 productos verificados`.

- [ ] **Step 6: Commit**

```bash
git add -A data img scripts/validate-data.js tests products.js
git commit -m "Move catalog and settings to JSON, rename photos, add data validator"
```

The site is broken between this commit and Task 3, because `script.js` still expects `PRODUCTS`. Tasks 2 and 3 ship in the same pull request.

---

### Task 3: Rework the page: data loading, WhatsApp checkout, social links, fixes

**Files:**
- Modify: `index.html` (CSP, script tags, order section, social containers), `script.js` (full rework), `style.css` (dedupe and new rules)
- Create: `assets/icons/{instagram,tiktok,facebook,youtube,x,whatsapp}.svg`
- Delete: `vista-contacto.png`, `vista-galeria.png`, `vista-inicio.png`, `vista-pedido.png`

**Interfaces:**
- Consumes: everything in `WI` (Task 1), and the data shape from Task 2.
- Produces DOM ids that later docs refer to: `#socialsNav`, `#socialsFooter`, `#contactBox`, `#cartList`, `#cartTotal`, `#orderNotes`, `#buyBtn`, `#orderMsg`, `#loadError`.

- [ ] **Step 1: Update `index.html`**
  - **CSP:** `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'`.
  - **Scripts:** load `lib.js` then `script.js`. Remove `products.js`.
  - **Order section:**
    - the cart list;
    - a total line;
    - the small text `Precio referencial: el valor final se confirma por WhatsApp.`;
    - `<label>Notas (opcional)<textarea id="orderNotes" maxlength="500" rows="3"></textarea></label>`;
    - `<p id="orderMsg" role="alert"></p>`;
    - `<button id="buyBtn" class="btn" type="button">Comprar por WhatsApp</button>`.
  - **Removed:** the `<form>`, the name/contact fields, the honeypot and the email button.
  - **New containers:** `<div id="socialsNav">` in the header after `<nav>`, `<div id="socialsFooter">` in the footer, and a hidden `<p id="loadError" role="alert" hidden>` at the top of `<main>`.
  - **Subtitle:** the order section reads `Agrega piezas desde la galería y envíanos tu pedido por WhatsApp. Te confirmamos precio y tiempo de entrega.`

- [ ] **Step 2: Add the icons.** Add monochrome SVGs taken from Simple Icons (CC0), with `fill="currentColor"` replaced by a fixed fill, since CSS cannot style an `<img>` SVG. Use a light color matching `--text` (`#ece9f5`) so they read on the dark background.

- [ ] **Step 3: Rewrite `script.js`**
  - **Startup:**
    - `async function loadData() -> { products, settings }` uses `fetch("data/products.json")` and `fetch("data/settings.json")`.
    - On any failure, show `#loadError` with `No pudimos cargar el catálogo. Recarga la página en unos minutos.` and stop.
  - **Keep:** the gallery, filters and lightbox from today's code, reading `WI.prepareCatalog(products)`.
  - **Cart:** a `Map<id, qty>` capped at `WI.MAX_QTY`. Show prices with `WI.formatCOP`, and "a cotizar" for null prices. Show the total as `WI.formatCOP(total)` plus ` + piezas a cotizar` when `hasQuote`.
  - **Buy button:**
    - If the cart is empty and `WI.cleanNotes(notes)` is empty, show `Agrega productos o escribe qué necesitas.` in `#orderMsg`.
    - Otherwise, `window.open(WI.whatsappUrl(settings.whatsapp, WI.buildOrderMessage(cart, byId, notes)), "_blank", "noopener,noreferrer")`.
  - **Removed:** the cooldown and the honeypot logic.
  - **Socials:**
    - Render each `settings.socials` entry with a non-null `WI.socialUrl(...)` as an icon link (`target="_blank" rel="noopener noreferrer"`, `aria-label` = network name) in `#socialsNav` and `#socialsFooter`, and as a card in `#contactBox`.
    - The contact box also gets WhatsApp (`https://wa.me/<digits>`), email (`mailto:`) and city.
  - **Lightbox focus:**
    - On open, store `document.activeElement` and focus `.lb-close`, and set `role="dialog"` and `aria-modal="true"` on `#lightbox`.
    - On close (button, backdrop or Escape), restore focus to the stored element.
    - Tab cycles only among the lightbox's buttons while it is open.

- [ ] **Step 4: Update `style.css`.** Merge the duplicated `.thumb` and `.brand` rules, remove the rules for the deleted form and honeypot, and add rules for `.socials` (icon row, 22 px icons, gap `.6rem`), `#orderNotes` and `#loadError`.

- [ ] **Step 5: Run the tests**

Run: `node --test tests/ && node scripts/validate-data.js`
Expected: PASS, and `OK: 41 productos verificados`.

- [ ] **Step 6: Verify in the browser.** Run `python -m http.server 8000` and open `http://localhost:8000/` in Chrome, then check:
  - 41 cards render, the filters work, and the lightbox opens.
  - **Lightbox keyboard:** Tab stays inside, Escape closes it, and focus returns to the thumbnail.
  - Adding "Espada WoW" shows "a cotizar", and the total gets ` + piezas a cotizar`.
  - **Buy button:** with an empty cart and empty notes, it shows the message and does not open WhatsApp. With items, the opened `wa.me` URL decodes to the exact message format.
  - The Instagram icon appears in the header, the footer and contact, and links to `https://instagram.com/wildinscription`.
  - **Load error:** temporarily rename `data/products.json`, reload, and confirm the Spanish error message shows instead of a blank page. Restore the file.
  - **Console:** no errors and no CSP violations.
  - **Phone width (390 px):** no horizontal scroll, and the header icons fit.

- [ ] **Step 7: Commit**

```bash
git add -A index.html script.js style.css assets/icons vista-*.png
git commit -m "Load data from JSON, WhatsApp-only checkout, social links, lightbox focus"
```

---

### Task 4: Build the deploy copy

**Files:**
- Create: `scripts/build-site.js`
- Test: `tests/build-site.test.js`

**Interfaces:**
- Produces: `buildSite(rootDir: string, outDir: string) -> { products: number }`.
  - It copies only `index.html`, `style.css`, `lib.js`, `script.js`, `robots.txt`, `sitemap.xml`, `assets/`, `img/` and `data/settings.json` into `outDir`.
  - It writes `outDir/data/products.json` with every product whose `visible === false` removed (the same JSON shape, 2-space indent).
  - It does not copy `docs/`, `tests/`, `scripts/`, `.github/`, `.pages.yml`, `CLAUDE.md`, `README.md` or `SECURITY.md`.
- CLI: `node scripts/build-site.js [outDir=_site]` cleans `outDir` first and prints `Built _site: N productos visibles`.

- [ ] **Step 1: Write the failing tests** using a temp dir from `fs.mkdtempSync`:
  - `build omits hidden products`: a fixture root with 2 products, one `visible: false` → `outDir/data/products.json` has 1 product, and the return value is `{ products: 1 }`.
  - `build copies only site files`: the fixture includes `docs/x.md`, `CLAUDE.md` and `tests/t.js`; they are absent from `outDir`, while `index.html`, `img/a.jpg` and `data/settings.json` are present.

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/`
Expected: FAIL with `Cannot find module '../scripts/build-site.js'`

- [ ] **Step 3: Implement `scripts/build-site.js`.** Use `fs.cpSync(..., { recursive: true })` for directories.

- [ ] **Step 4: Run the tests and the CLI**

Run: `node --test tests/ && node scripts/build-site.js && ls _site`
Expected: PASS, and `Built _site: 41 productos visibles`. Add `_site/` to `.gitignore` (create the file).

- [ ] **Step 5: Commit**

```bash
git add scripts/build-site.js tests/build-site.test.js .gitignore
git commit -m "Add deploy build that drops hidden products"
```

---

### Task 5: Image cleanup and the deploy workflow

**Files:**
- Create: `scripts/clean-images.sh`, `.github/workflows/deploy.yml`, `.gitattributes`

**Interfaces:**
- Consumes: the `scripts/validate-data.js` CLI (Task 2) and the `scripts/build-site.js` CLI (Task 4).
- Produces: `scripts/clean-images.sh [dir=img]` processes only files that need it:
  - A file needs cleaning when it has any metadata profile (`identify -format '%[profiles]'` is non-empty, or it has EXIF properties) or its width or height exceeds 1600.
  - Each such file gets `mogrify -auto-orient -strip -resize '1600x1600>' -quality 82`.
  - It prints `cleaned: <file>` per file and `nothing to clean` when none. Running it twice in a row changes nothing the second time.

- [ ] **Step 1: Write `scripts/clean-images.sh`.** Use `set -euo pipefail` and loop over `*.jpg *.jpeg *.png *.webp` with `nullglob`. Apply `-auto-orient` before `-strip`, so portrait phone photos are not left rotated once the orientation tag is gone.

- [ ] **Step 2: Verify idempotence locally, or in a throwaway CI run if ImageMagick is not installed locally**
  1. Copy one current photo, add metadata with `mogrify -set comment test` (or `exiftool`), and confirm the script prints `cleaned: …`.
  2. Run it again and confirm `nothing to clean`.
  3. Run it on the real `img/` and confirm `nothing to clean`. The current photos have no EXIF; if any exceed 1600 px, accept that one-time cleanup.

- [ ] **Step 3: Write `.github/workflows/deploy.yml`**
  - **Trigger:** `on: push: branches: [main]` and `workflow_dispatch`.
  - **Concurrency:** `group: deploy`, `cancel-in-progress: false`.
  - **Permissions:** `contents: write`, `pages: write`, `id-token: write`, `issues: write`.
  - **Job `build`** on `ubuntu-latest`:
    1. Checkout.
    2. `actions/setup-node` with node 22.
    3. `sudo apt-get install -y imagemagick` (skip if already present).
    4. `bash scripts/clean-images.sh img`.
    5. If `git status --porcelain img` is non-empty: commit as `github-actions[bot]` with message `Clean uploaded photos (metadata stripped, resized)`, then `git pull --rebase && git push`.
    6. `node --test tests/`.
    7. `node scripts/validate-data.js 2>&1 | tee validation.txt`, failing the step on a non-zero exit (`set -o pipefail`).
    8. `node scripts/build-site.js _site`.
    9. `actions/configure-pages`, then `actions/upload-pages-artifact` with `path: _site`.
  - **Job `deploy`:** `needs: build`, environment `github-pages`, `actions/deploy-pages`.
  - **Job `report-failure`:**
    - It runs with `needs: [build, deploy]` and `if: failure()`.
    - It uses `gh` with `GH_TOKEN: ${{ github.token }}` to find an open issue labeled `deploy-failure`. It comments on it, or creates one titled `La página no se publicó` if none is open.
    - The body includes the run URL and the contents of `validation.txt`. Pass it between jobs as an artifact, or put the step in `build` with `if: failure()` instead, which is simpler.
    - Create the label if it is missing.
- [ ] **Step 4: Write `.gitattributes`** with `* text=auto eol=lf` and `*.jpg *.jpeg *.png *.webp *.ico binary`. This stops the CRLF warnings and phantom diffs. Run `git add --renormalize .` and confirm that only line-ending changes appear.

- [ ] **Step 5: Lint the workflow.** Check it with `actionlint` if available (`docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint`). Otherwise, review it against the GitHub Pages starter workflow. Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add scripts/clean-images.sh .github/workflows/deploy.yml .gitattributes
git commit -m "Add photo cleanup and validated GitHub Pages deploy workflow"
```

The workflow is exercised for real in Task 7, after the owner switches Pages to Actions.

---

### Task 6: Pages CMS configuration and the editor guide

**Files:**
- Create: `.pages.yml`, `docs/editor-guide.md` (Spanish)

**Interfaces:**
- Consumes: the data shape (Task 2), `CATEGORIES` and `NETWORKS` (Task 2).
- Produces: `.pages.yml`, which the Task 2 test `pages config lists every category` now checks (no longer skipped).

- [ ] **Step 1: Write `.pages.yml`**
  - **Media:** `media: { input: img, output: img, extensions: [jpg, jpeg, png, webp], rename: safe }`.
  - **Commit template:** `update: "Actualizar {path} (Pages CMS)"`.
  - **`settings.content.merge: true`.**
  - **Content item `productos`:**
    - `label: Productos`, `type: file`, `path: data/products.json`, `list: true`.
    - Fields, with Spanish labels:
      - `name` → `Nombre` (string, required);
      - `category` → `Categoría` (select, `values` = the 7 categories verbatim);
      - `price` → `Precio (COP, vacío = consultar)` (number);
      - `weight` → `Peso` (string);
      - `time` → `Tiempo de impresión` (string);
      - `images` → `Fotos` (image, `multiple: { max: 8 }`, required);
      - `visible` → `Visible en la tienda` (boolean, default true).
  - **Content item `contacto`:**
    - `label: Contacto y redes`, `type: file`, `path: data/settings.json`.
    - Fields:
      - `whatsapp` → `WhatsApp (con código de país, solo números)`;
      - `email` → `Correo`;
      - `city` → `Ciudad`;
      - `socials` → `Redes sociales`: object list with `network` → `Red` (select over `NETWORKS`, labels `Instagram/TikTok/Facebook/YouTube/X`) and `handle` → `Usuario (sin @)`.

- [ ] **Step 2: Run the tests**

Run: `node --test tests/`
Expected: PASS, including `pages config lists every category`.

- [ ] **Step 3: Write `docs/editor-guide.md` in Spanish, about one page.** It covers:
  - how to sign in from the email invitation;
  - adding, editing, reordering and deleting a product;
  - hiding a sold-out piece with "Visible en la tienda";
  - uploading photos from the phone, or exporting them as JPG from a computer;
  - turning off camera location if possible (the git-history caveat in the spec);
  - changes appearing within about 2 minutes;
  - "si en 5 minutos no ves tu cambio, avisa al dueño".

- [ ] **Step 4: Commit**

```bash
git add .pages.yml docs/editor-guide.md
git commit -m "Add Pages CMS config and Spanish editor guide"
```

The CMS combination (`type: file` + `list: true` with an image-list field) is verified for real in Task 7.

---

### Task 7: Docs, go-live, and end-to-end verification

**Files:**
- Modify: `README.md`, `SECURITY.md`, `CLAUDE.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Update the docs**
  - **Everywhere:** test command `node --test tests/`, data check `node scripts/validate-data.js`, and local preview `python -m http.server 8000` (the site no longer works from `file://`).
  - **`CLAUDE.md`:** rewrite the Architecture and Security-invariants sections for:
    - `lib.js`, `script.js` and the `data/` files;
    - slug ids;
    - WhatsApp-only checkout;
    - the workflow pipeline;
    - `connect-src 'self'`;
    - the removal of the honeypot, cooldown and form validation.

    Keep the `innerHTML`, catalog-total, `MAX_QTY` and CSP rules.
  - **`SECURITY.md`:** describe the new protections and the photo-metadata handling, including the git-history caveat.

- [ ] **Step 2: Run everything**

Run: `node --test tests/ && node scripts/validate-data.js && node scripts/build-site.js`
Expected: all pass. Commit with `git commit -m "Update docs for JSON data, CMS and WhatsApp checkout"`.

- [ ] **Step 3: Open the pull request** from `docs/catalog-cms-design` (rename the branch to `feature/catalog-cms` first) to `main`, with the spec, the plan, and the test results in the body. The owner reviews and merges. **Do not merge it yourself.**

- [ ] **Step 4: Owner actions, requested in Spanish with exact click paths**
  1. Install the Pages CMS GitHub App on `wilddobb11/test1` only, from `app.pagescms.org`.
  2. Switch Pages to GitHub Actions. With the owner's OK, Claude runs `gh api -X PUT repos/wilddobb11/test1/pages -f build_type=workflow`.

  These happen before or right after the merge. Until Pages uses Actions, the merged site is served from the branch and works, but hidden products are not filtered and photos are not cleaned.

- [ ] **Step 5: Verify the live pipeline**
  - The first workflow run after the merge succeeds, and `https://wilddobb11.github.io/test1/` shows 41 products, WhatsApp checkout and social icons.
  - **Through Pages CMS, as the owner:**
    1. Edit one product's price, save, and confirm the live site shows it within about 2 minutes.
    2. Upload a phone photo with location data to a test product, and confirm the cleanup commit appears and the served image has no EXIF.
    3. Set that test product hidden, and confirm it disappears from the live site and from the live `data/products.json`.
    4. Revert all of it.
  - **Break the data on purpose:** give two products the same name through the CMS, and confirm the run fails, the site stays on the previous version, and an issue `La página no se publicó` appears with the Spanish message. Fix it, and confirm the next run deploys.

- [ ] **Step 6: Hand over.** Tell the owner, in Spanish, what is live, then ask for:
  - the real contact data and social handles, entered through the CMS by the owner or the editor;
  - new photos for the two katanas;
  - which prototypes to hide;
  - the editor's email, for the owner to invite.

  Update the spec's Brainstorming record with the go-live outcome.
