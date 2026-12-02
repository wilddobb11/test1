# Catalog editing without code, and WhatsApp checkout: design

Date: 2026-11-30 (updated 2026-12-01)
Status: approved by the owner on 2026-12-01, including the "Code quality, portfolio and hosting phases" section, repo name `wild-inscription` and the MIT-code/content-reserved license

## Intent

The Wild Inscription site (static HTML/CSS/JS on GitHub Pages, repo `wilddobb11/test1`) shows a gallery of 3D-printed products, builds orders that go out by WhatsApp or email, and lists contact details. Today the catalog lives in `products.js` and the contact data in the `CONFIG` block of `script.js`. Only someone comfortable editing JavaScript can update either.

The owner expects the catalog and site updates to be done by **another person who does not know how to program**. The catalog changes often. That person needs to add, edit, hide and remove products and their photos, and fix the contact data, through forms. They must never touch code, and a mistake on their part must not take the site down.

The owner described the customer side as follows. A customer should be able to:

- browse the site and explore the many pieces that have been made;
- add any piece they like to a cart;
- press "buy" and land in a chat with the owner;
- see the owner's social networks, such as Instagram.

Prices and custom quotes are settled in that chat.

## Goals

- A customer can go from the gallery, through a cart, to a WhatsApp chat with the owner. The chat opens with the order already written, so the customer only has to press send.
- The owner's social networks are visible from anywhere on the page.

- A non-programmer can, from a browser and without a GitHub account:
  - add, edit, reorder, hide and delete products, including uploading photos;
  - edit the contact data (WhatsApp, email, city) and the list of social networks.
- Each save reaches the live site automatically within a few minutes.
- A save that would produce a broken catalog is never published. The live site stays on the last good version, and the owner is notified.
- Photos taken on a phone can be uploaded without editing them first. Location and other metadata never end up in the public repo, and stored photos are web-sized, so the repo does not balloon.
- No recurring cost.

## Non-goals

- Online payments, stock tracking, or cart persistence.
- Visual redesign of the site.
- Rendering products into the HTML for SEO or social previews.
- Migrating to the custom domain.
- Branch protection and collaborator setup beyond what this feature needs.
- A price-quote calculator. Quotes happen in the WhatsApp chat.
- Ordering by email or any channel other than WhatsApp.
- Changing how products are displayed: the current card fields, including weight and print time, keep rendering as they do now. Only the order section and the social links change.

## Anti-goals (failure even if it technically works)

- The editor can break the live page with a typo.
- The setup requires a paid subscription.
- The catalog becomes locked into a service. It must remain a plain file in the repo that can be edited by hand if the service disappears.
- The CSP is loosened to allow third-party origins.

## Approaches considered

| Approach | Trade-offs | Verdict |
|---|---|---|
| **A. Git-based visual editor (Pages CMS) on the current site** | Free hosted service, keeps the current site and design, form fields constrain input, photos uploaded from the same form. Requires a one-time setup and a GitHub App with write access to the repo; saves commit straight to `main`. | **Picked by the owner** |
| B. Google Sheets as catalog, synced by a scheduled job | The editor already knows spreadsheets, but photos would have to live in Drive and be synced (fragile), and typos surface only at publish time. | Rejected |
| C. Hosted store builder (Shopify, Tiendanube, Wix) | Easiest for the editor and includes COP payments, but has a monthly cost, discards the current site, and these platforms are often strict about weapon replicas. | Rejected |

Editing `products.js` directly in GitHub's web editor was dismissed early: it is as fragile as editing it locally.

## Decisions

### Decided with the owner

- Use Pages CMS (hosted, free tier at `app.pagescms.org`), configured by `.pages.yml` at the repo root.
- The editor gets in by an email invitation from the owner and needs no GitHub account.
- The editor can manage products and contact data. Each product has a **"visible in store"** switch, so sold-out pieces can be hidden without deleting them. Hiding is only about the gallery, not secrecy: hidden products may stay readable in the public repo.
- **Photo cleanup (owner chose this over keeping originals):** after each upload, the photo is replaced in the repo by a cleaned version. Location and all other metadata are stripped, and the photo is resized to web size (long side about 1600 px, compressed). The repo does not keep full-quality originals; the owner keeps those elsewhere if wanted.
- Categories come from a fixed list in the editor, so they cannot be misspelled. Adding a new category is a config change made by whoever administers the repo.
- Each save publishes after an automatic check. There is no human review step.
- Existing photos are renamed to descriptive names. New uploads are named automatically and limited to JPG, PNG and WebP.
- **WhatsApp-only checkout (owner picked this over keeping email, or keeping the current form):**
  - The order section becomes the cart, an optional notes field, and one button, "Comprar por WhatsApp".
  - The name and contact fields and the email option are removed. WhatsApp already identifies the customer, and email links fail silently on computers without a mail client.
  - The button opens `wa.me` with the order pre-written: each line as quantity × name (price, or "a cotizar"), the estimated total plus "+ piezas a cotizar" when any apply, and the notes.
  - Pieces without a price can be added to the cart and are listed as "a cotizar".
  - Email stays only as a contact detail.
- **Social networks** appear in the header and the footer as well as the contact section. The editor maintains them as a list.

### Builder's calls (made by Claude, approved by the owner)

- **Data files:**
  - `data/products.json`: a top-level array, edited as a Pages CMS `type: file` with `list: true`.
  - `data/settings.json`: an object holding:
    - `whatsapp`: digits with country code;
    - `email`;
    - `city`;
    - `socials`: a list of { `network`: select (Instagram, TikTok, Facebook, YouTube, X), `handle` }. The site builds each profile URL from the network and the handle.

  `products.js` and the `CONFIG` block are removed.
- **Product fields:**
  - `name`: string, required;
  - `category`: select from the current 7 categories;
  - `price`: integer COP, optional — empty means "Consultar precio";
  - `weight`: string, optional;
  - `time`: string, optional;
  - `images`: one or more images, required;
  - `visible`: boolean, default true.

  Gallery order is the array order.
- **Ids:** generated in `script.js` as a slug of `name`. The check enforces unique slugs. Because the cart is not persisted, renaming a product breaks nothing.
- **Loading:** `script.js` fetches both JSON files at startup, freezes the result, then renders as today. If the fetch fails, it shows a short Spanish message instead of an empty page. The CSP gains `connect-src 'self'` only. Consequence: the site no longer works from `file://`, so local preview needs a static server such as `python -m http.server`. The README and CLAUDE.md must say so.
- **Publishing:** GitHub Pages switches from "deploy from branch" to a GitHub Actions workflow. On every push to `main`, the workflow:
  1. cleans any photo in `img/` that still has metadata or exceeds web size (see Photo cleanup), and commits the cleaned files back with the same filenames;
  2. runs the catalog check;
  3. builds a deploy copy of the site, leaving out hidden products, and deploys it.

  If the check fails, nothing is deployed.

  The same run continues with the cleaned files. A push made with the workflow's own `GITHUB_TOKEN` does not trigger another run, so there is no loop. The cleanup commit touches only image files and keeps their names, so it does not conflict with the editor's next edit to `data/products.json`.
- **Failure notification:** commits made through Pages CMS are authored by its GitHub App, so GitHub's usual "your workflow failed" email may not reach the owner. On failure, the workflow therefore opens (or comments on) a GitHub issue, which notifies the owner as a repo watcher.
- **Failure recovery:** a failed save stays on `main`, so later saves keep failing until it is fixed. There is no automatic revert, because that would silently throw away the editor's work. Instead:
  - The form constraints (required fields, category select, number field) prevent most errors up front. What remains is mainly duplicate names and missing images.
  - Check messages are in Spanish and name the product and the field, e.g. `Producto "Katana morada": falta la foto img/katana-morada-1.jpg`. The issue quotes them, so the problem can be fixed through the editor itself.
  - The editor guide says: if a change does not appear on the site within 5 minutes, tell the owner.
- **Hidden products:** the deploy copy leaves out products with `visible: false`, so they are not served by the site. They remain in the public repo, which is fine because hiding is for sold-out pieces.
- **Catalog check:** the current test is rewritten against the JSON files and renamed to `tests/catalog.test.js`. It verifies:
  - the JSON parses;
  - required fields are present;
  - prices are a positive integer or empty;
  - every referenced image exists;
  - names and slugs are unique;
  - the contact fields are well formed: WhatsApp digits only, a valid email, and social handles without `@`, spaces or a full URL.
- **Image paths:** product images are stored in `img/`. GitHub Pages serves the site under `/test1/` today, so paths written into the JSON must work under a sub-path, which means no leading `/`. If Pages CMS insists on writing a leading slash, `script.js` normalizes it.
- **Editor language:** the Pages CMS labels and a one-page editor guide (`docs/editor-guide.md`) are in Spanish. This content is for a Spanish-speaking non-programmer, so it falls under the project's customer-facing-Spanish exception.
- **Simplification:** with WhatsApp-only checkout, the order form, its name/email/phone validation, the honeypot and the 30-second cooldown are all removed. The page sends nothing to a server, so they protected nothing, and the cooldown locked users out when a popup blocker stopped WhatsApp from opening. These stay:
  - stripping control characters from the notes, plus a length limit;
  - `MAX_QTY`;
  - building the DOM without `innerHTML`;
  - recomputing totals from the catalog.

  SECURITY.md and the security-invariants section of CLAUDE.md are updated to match.
- **Social icons:** local SVG files in `assets/`, so the CSP stays `'self'`-only.
- **Small fixes from the code review, done while reworking `script.js`:**
  - lightbox focus handling (focus moves in on open, returns on close, Escape works);
  - removing the outdated `vista-*.png` screenshots from the published site;
  - deduplicating the CSS rules.
- **Upload formats:** JPG, PNG and WebP only. Uploading from the phone's browser converts iPhone HEIC photos to JPEG automatically. The editor guide tells anyone uploading from a computer to export photos as JPG first. No HEIC support in the build.

## Constraints

- **Static hosting:** GitHub Pages for the pre-launch, then Cloudflare Pages (see *Code quality, portfolio and hosting phases*). No server code.
- **CSP:** stays `'self'`-only. No third-party origins.
- **Repo access:** the repo is public, and the Pages CMS GitHub App needs contents write access. The workflow also needs `contents: write` for the photo-cleanup commit, plus `issues: write`.
- **Photos in git history:** an uploaded photo exists in git history, metadata included, between the upload commit and the cleanup commit, and it stays in history afterwards. The cleanup keeps metadata out of the current files and the published site, but not out of history. This is accepted; rewriting history on every upload is not worth it.
- **Free-tier limits:** no editor roles, and drafts stay local to the editor's browser.
- **Future conflict with branch protection:** if `main` later requires pull requests, the Pages CMS app must be on the bypass list, or the editor cannot save.
- **Untested config combination:** Pages CMS docs document `type: file` + `list: true` and `object` lists, but this exact combination (top-level product array with an image-list field) must be verified on a test project before inviting the editor.
- **Current data must carry over:** all 41 products, prices and photos. "Katana negra" and "Katana morada" share photo `09` today; they keep sharing it until the owner supplies a new photo.

## Owner actions (Claude cannot do these)

1. Sign in at `app.pagescms.org` with the GitHub account, and install the Pages CMS GitHub App on `wilddobb11/test1` only.
2. Switch GitHub Pages to deploy from GitHub Actions (or let Claude do it via `gh`, with the owner's OK).
3. Invite the editor by email from the project's Collaborators page, once the setup is verified.
4. Replace the placeholder contact data, through the editor itself.

## Left to the builder

- Exact image tool and settings for the resize step.
- The workflow layout, and whether the check runs as a separate job.
- How category labels map to stored values.
- Wording of the fallback error message.
- The structure of the editor guide.
- The commit message template for CMS saves.
- Descriptive filenames for the 45 existing photos.

## Code quality, portfolio and hosting phases (added 2026-12-01)

### Why

The project serves two purposes:

- it is the real store;
- it is the owner's showcase when selling websites to clients or applying for web-development work.

The two audiences look at different things:

- **Clients** judge the live result: mobile, speed, search presence, a custom domain.
- **Programmers and employers** open the repo and judge readability, standard tooling, tests, history, and whether the owner can explain the decisions.

The code must therefore read as on par with current industry practice, not just work.

### Phases (decided with the owner)

1. **Pre-launch on GitHub Pages:** everything in this document, including the code-quality work below. GitHub Pages' terms disallow sites primarily for commercial transactions. The owner accepts that risk for a short pre-launch.
2. **Launch:**
   - move hosting to Cloudflare Pages (free, commercial use allowed, real HTTP security headers);
   - connect the custom domain at the same time, so the store's address changes only once.

   This is a separate later change: only the deploy step of the workflow changes, plus a `_headers` file.
3. **Later, once the store is selling:** evaluate rebuilding with a static site generator such as Astro, so each product gets its own indexable page. Not in scope now.

### Tooling approaches considered

| Approach | Trade-offs | Verdict |
|---|---|---|
| **A. ESLint + Prettier** | The most widely used JavaScript linter and formatter, recognized instantly by evaluators; two tools to configure | **Picked by the owner** |
| B. Biome | One fast tool for both, but less widely recognized | Rejected |
| C. No `package.json`, tools run ad hoc in CI | Unusual and not reproducible | Rejected |

### Decided with the owner

- **Dev-only tooling:** a `package.json` for development tooling only (ESLint, Prettier). The published site keeps zero runtime dependencies. This replaces the earlier "no `package.json`" rule.
- **The evaluator findings get fixed:**
  - compact style and one-letter names;
  - one large block of code;
  - missing standard tooling;
  - weak first impression of the repo (name, loose screenshots, no `.gitignore`, no license);
  - Spanish identifiers.
- **History:** git history is not rewritten. All commits from now on are in English.
- **AI assistance is disclosed openly:** the README presents the project as AI-assisted development with documented design decisions. The owner should be able to explain any part, and Claude explains decisions as it builds.

### Builder's calls (made by Claude, approved by the owner)

- **ES modules:** they replace the global classic scripts. `index.html` loads one entry point with `<script type="module" src="js/main.js">`, which the `'self'` CSP allows. Layout, one responsibility per file:

  | File | Responsibility |
  |---|---|
  | `js/catalog.js` | categories, slugs, preparing the catalog |
  | `js/cart.js` | quantity limit and totals |
  | `js/order-message.js` | notes cleanup, the WhatsApp message and URL |
  | `js/format.js` | COP formatting |
  | `js/social.js` | networks and profile URLs |
  | `js/dom.js` | the `el()` helper |
  | `js/ui/gallery.js` | gallery and filters |
  | `js/ui/lightbox.js` | photo viewer |
  | `js/ui/cart-view.js` | cart and buy button |
  | `js/ui/contact.js` | contact section and social links |
  | `js/main.js` | loads the data and wires everything together |

  Node scripts and tests use the same modules, so the category list has one source (`js/catalog.js`).
- **`package.json`:**
  - `"private": true`, `"type": "module"`, `engines.node >= 22`;
  - devDependencies: `eslint`, `@eslint/js`, `globals`, `prettier`, `typescript`. The lockfile is committed.
  - Scripts:
    - `test` (`node --test`)
    - `lint`
    - `format` / `format:check`
    - `typecheck`
    - `validate` (data check)
    - `build`
    - `check` (all of the above except `format` and `build`)
- **ESLint:** flat config (`eslint.config.js`) with the recommended rules, plus:
  - `eqeqeq`;
  - `prefer-const`;
  - `no-unused-expressions`, which forbids ternaries used as statements;
  - `id-length` with a minimum of 2, exceptions for `_` and `i`.

  Browser globals apply to `js/`, Node globals to `scripts/` and `tests/`.
- **Prettier:** default settings, except `printWidth: 100`.
- **Types:** JSDoc type annotations on every exported function and on the data shapes (`Product`, `Settings`). TypeScript checks them with `checkJs` and `noEmit` from a `jsconfig.json`. The project is not converted to TypeScript.
- **Workflow:** runs `npm ci` and `npm run check` before validating and building. Formatting or lint errors block a deploy, like data errors. Pages CMS edits only touch JSON, which Prettier ignores (`.prettierignore` lists `data/`), so the editor cannot trip the formatter.
- **Repo hygiene:**
  - `.gitignore` (`node_modules/`, `_site/`);
  - `.editorconfig`;
  - `.gitattributes` (LF line endings);
  - the loose `vista-*.png` screenshots are deleted, and fresh screenshots live in `docs/screenshots/`.

  The build copies only site files, so none of the tooling files are published.
- **README:** in English, written as a case study:
  - what it is, with the live link and screenshots;
  - features;
  - an architecture sketch;
  - key decisions and trade-offs, linking to the specs;
  - how to run and test it;
  - the AI-assisted development note;
  - the license.
- **Repo rename:** do it now, before the pre-launch, so the public address changes only once more (at the custom-domain launch). The proposed name is `wild-inscription`. GitHub redirects the old repo URL, but the Pages address changes to `wilddobb11.github.io/wild-inscription/`, so the canonical, Open Graph, `sitemap.xml` and `robots.txt` URLs are updated with it.
- **License:** MIT for the code. Photos, logo and the brand are excluded and stay all rights reserved, stated in `LICENSE` and the README. This shows the code openly to evaluators without giving away the store's content.

## Brainstorming record

How this design was reached, as questions and answers from the conversation with the owner on 2026-11-30. The conversation was in Spanish; this is an English summary. "Owner" is the site owner; "Claude" is the assistant.

### 1. Starting point

**What is the project meant to be?** (stated by the owner)
A website for a 3D-printing store: a gallery, ordering, price quotes and contact. It will be in Spanish with prices in COP. The catalog will be updated over time, and the site will move to its own domain soon. It is a real store, not a test site.

### 2. Review of the current site

**Owner: "Read the current project and the page, and tell me what you think."**

Claude's answer, in short:

- **Strengths:**
  - a professional, coherent look;
  - ordering through WhatsApp suits a small Colombian store, with no server and no cost;
  - the catalog is easy to maintain in one file;
  - security is solid, the site loads fast, and SEO metadata is in place.
- **What would hold back sales:**
  1. The contact data are placeholders, so orders cannot reach the owner today.
  2. Two katanas share the same photo.
  3. Prototypes and test pieces are mixed into the catalog.
  4. Quoting is weak: 9 of 41 products say "Consultar precio", and custom work is a free-text box only.
  5. The gallery opens with realistic gun replicas while the brand presents itself as cosplay and fursuit. Ad platforms may also restrict weapon replicas.
  6. Minor issues: home-made photos, workshop data (weight and print time) shown to customers, and a cart that is lost on reload.

**Claude: "When someone lands on the page, what would you most like them to do?"**
Open. The owner moved on to the code review, and this question remains unanswered. It matters for a later redesign: lead with the catalog and cart, with custom quotes, or with the portfolio.

### 3. Review of the code

**Owner: "Now, what do you think of the code itself?"**

Claude's answer, in short:

- **Good:**
  - about 200 lines of dependency-free, readable JS;
  - DOM built safely without `innerHTML`, and a strict CSP;
  - decent basic accessibility;
  - light, lazy-loaded images.
- **Small faults:**
  - The 30-second cooldown starts even when a popup blocker stops WhatsApp from opening.
  - The lightbox does not manage keyboard focus.
  - The honeypot and cooldown protect nothing, because the form sends nothing to a server.
  - Outdated screenshots are published with the site, and some CSS rules are duplicated.
- **Debt that shows as the catalog grows:**
  - product ids depend on list order;
  - photos are numbered (`01.jpg`…), which hides which photo belongs to which product;
  - products are rendered only by JavaScript, so social previews and some search engines cannot see them;
  - only the catalog is tested.

**Claude: "Who will update the catalog day to day, and how comfortable is that person editing a code file?"**
Owner: the idea is still very basic, but the catalog and site updates will probably be done by another person who does not know how to program.

### 4. Choosing an approach

**Owner: "What options and optimizations do you suggest?"**

Claude laid out three approaches (see *Approaches considered*):

- A. a visual editor (Pages CMS) on the current site;
- B. Google Sheets as the catalog;
- C. moving to a hosted store builder.

Claude recommended A: it lets a non-programmer manage products and photos without paying or rebuilding what already works. Editing the code file in GitHub's web editor was ruled out as equally fragile. Improvements recommended under any approach:

- fixed product ids;
- descriptive photo names with automatic compression;
- an automatic check before publishing.

**Owner: "Detail what would happen with option A: what you would do and how it would work."**

Claude described the result:

- **The editor's day to day:** the editor is invited by email (no GitHub account needed), edits products and contact data in forms, and saves. The site updates within a couple of minutes.
- **Behind the scenes:** an automatic check runs before publishing. If it fails, the site stays on the last good version and the owner is notified.
- **Claude's work:**
  - move the catalog and contact data out of code into data files;
  - configure the editor, including a "visible in store" switch and a fixed category list;
  - rename the photos;
  - add the check-and-publish workflow;
  - test everything before inviting anyone.
- **Limits:**
  - no human review before publishing;
  - a future conflict with branch protection;
  - drafts stay local to the editor's browser;
  - reliance on a free external service, with the data staying in the repo;
  - the editor's app gets write access to the repo.

**Owner: "Yes, write the document."**

### 5. Questions raised by the design review

Before the document was handed over, a reviewer read it as a builder would. Claude settled the minor points itself:

- **A failed save:** no automatic revert. Check messages are in Spanish and name the product and field, and the editor tells the owner if a change doesn't appear within 5 minutes.
- **Upload formats:** JPG, PNG and WebP only. The phone browser converts iPhone HEIC photos to JPEG.

Two questions went to the owner, and a third point needed the owner's sign-off:

**Phone photos often carry GPS location, and the repo is public. Keep originals (and ask editors to disable location), or replace each upload with a cleaned, web-sized version?**
Owner: replace each upload with a cleaned, web-sized version (option a). Claude checked the 45 existing photos, and none carry metadata.

**Is hiding a product only about sold-out pieces, or also about keeping unreleased designs private?**
Owner: only sold-out pieces.

**Do you approve Claude's calls?** These include removing the honeypot and cooldown (and updating SECURITY.md and CLAUDE.md to match), slug ids, deploying with GitHub Actions, and allowing `connect-src 'self'` in the CSP.
Owner: approved.

### 6. The role of AI in the project (2026-12-01)

**Owner: "What do you think of my use of AI in this project?"**

Claude's answer, in short:

- **Strengths:**
  - the site was built by Claude in the cloud and continued locally with Claude Code;
  - project context sits in the right places (the checked-in CLAUDE.md, the global language rule, memory);
  - changes now go through branches and pull requests;
  - design is discussed before building.
- **Concerns:**
  - AI output went in largely unreviewed. The "anti-spam" protections protect nothing, and catalog content errors (a shared photo, test pieces) shipped.
  - Commits made from the owner's machine expose a personal email in a public repo.
  - With auto mode on and `main` unprotected, AI can publish straight to the live site.
  - The cloud sessions do not see the local-only language rule or memory.
  - The full design process is heavy for small changes.

**Claude: "What role do you want AI to have in this project from now on?"**
Owner: the AI should code the complete site, ready for use, and ask whatever questions and make whatever requests are needed.

### 7. What the site is for, and checkout (2026-12-01)

**Claude (repeating the open question from section 2): "When someone lands on the page, what would you most like them to do?"**
Owner:

- a customer should be able to view the page, explore the many pieces that have been made, add anything they like to a kind of cart, and, on pressing "buy", be sent to a chat with the owner;
- they should also see the owner's social networks, such as Instagram;
- the person who runs the site needs easy control of it when updating and adding to the catalog.

**Claude's playback and proposal:**

- **Mostly kept:** the current site already does most of this. The gallery and cart stay, and pieces without a price enter the cart as "a cotizar". Quotes happen in the chat, so no separate quote tool is needed.
- **Social networks:** shown in the header and footer too, editable as a list in the editor.
- **"Buy":** should open WhatsApp directly with the order written out, without asking for name and contact first.

**Owner: "Explain that last part. What do you suggest?"**
Claude explained that, today, the customer must type a name and a WhatsApp number or email, then choose WhatsApp or email. That is redundant in a WhatsApp chat, each field is a chance to abandon, and email links fail silently without a mail client. Claude offered three options and recommended A:

- A. WhatsApp only;
- B. WhatsApp plus a small email link;
- C. keep the current form.

**Owner:** option A, WhatsApp only.

### 8. Sign-off (2026-12-01)

The owner approved this document by starting the build plan. The plan is at `docs/superpowers/plans/2026-12-01-catalog-cms-whatsapp-checkout.md`.

### 9. Code quality, architecture and purpose (2026-12-01)

**Owner: "How on par is the code with what the international market uses? Does it look professional and understandable to programmers who might evaluate it?"**

Claude's answer, in short:

- **Above average:** security, simplicity and the design process.
- **What an evaluator would flag:**
  - a compact style with one-letter names;
  - everything in one block, with no modules;
  - no linter, formatter or CI;
  - the repo's first impression (named `test1`, loose screenshots, no `.gitignore` or license, mixed-language history);
  - Spanish identifiers.
- **AI authorship:** the commits disclose it, so evaluators will expect the owner to explain each decision.

**Owner: "Is the architecture on par with today's market?"**

Claude's answer, in short:

- **On par:** the static site plus data files plus a git-based editor plus automatic deploys is a modern, recognized pattern. No database is the right call at this size, and WhatsApp checkout is standard practice in Latin America.
- **Behind:**
  1. GitHub Pages' terms disallow sites primarily for commercial transactions, and it cannot set real security headers. Cloudflare Pages or Netlify are the usual choice for businesses.
  2. Rendering the catalog in the browser is less common now than generating HTML per product (for example with Astro).
- **Not recommended:** a heavy framework such as React or Next.js.

**Claude: "Who would those programmers be, and why would they evaluate your code?"**
Owner: from a commercial point of view, any programmer evaluating how well the owner builds websites, whether to sell the website or to get hired to build websites.

**Claude's playback:** two audiences, clients (the live result) and programmers or employers (the repo). Claude proposed:

- renaming the repo;
- a case-study README;
- readable modular code with standard tooling;
- moving hosting to Cloudflare with the custom domain;
- disclosing AI assistance openly.

Claude then asked which weighs more if they conflict, launching soon or maximum portfolio polish.

**Owner: "I like that approach, but can we pre-launch on GitHub Pages and move to Cloudflare or another host later?"**
Claude:

- **Yes, technically easy:** the deploy step is decoupled from the build, paths are relative, and Pages CMS doesn't depend on the host.
- **The risk:** the pre-launch still breaches GitHub Pages' terms. The risk is low for a few weeks, but real.
- **Domain timing:** connect the custom domain only when moving to Cloudflare, so the address changes once.
- **Proposed phases:** pre-launch on GitHub Pages with the code-quality work; launch on Cloudflare with the domain; later, evaluate Astro.

**Owner:** yes to the phases, and fix the linter/formatter and everything an evaluator would flag.

**Claude laid out the tooling approaches:**

- A. ESLint + Prettier (recommended);
- B. Biome;
- C. no `package.json` (dismissed).

Claude explained that a dev-only `package.json` keeps the published site dependency-free.

**Owner:** option A.

### 10. Sign-off of the code-quality section (2026-12-01)

Owner: yes to the section, the repo name `wild-inscription` and the license (MIT for code; photos, logo and brand reserved).

### 11. Execution and go-live (2026-12-01)

**Owner: execute the plan with subagents.** Claude built the nine tasks with a review after each one and a final whole-branch review, then opened PR #3.

**Before the PR, Claude asked about commit e-mail, contact data and the Pages source.**

- **Owner:** keep placeholder contact data for now; the owner will replace it later.
- **Owner: "What changes when moving GitHub Pages to Actions?"** Claude: the workflow publishes only the built `_site/` after the checks pass, so tooling files stop being public and a failed run keeps the last good version online. The URL and cost stay the same.
- **Owner:** rewrite the unpushed commits to the GitHub noreply e-mail, and switch Pages to GitHub Actions.

**Owner merged PR #3.** The first Actions deploy succeeded; tooling files return 404 on the live site.

**Owner: "Is there any extra cost for Pages CMS?"** Claude checked the official site: the hosted free plan has no time limit and covers everything this site uses (editing, Git media, e-mail-invited editors). Pro (per repository) only adds granular roles, cloud storage and larger API/AI allowances. The core is MIT-licensed and self-hostable.

**Live tests run by the owner in Pages CMS:**

- **Price edit:** published. "Pistola para cosplay" and "Pistola Desert Eagle" went to $70.000 (the owner confirmed both were intended).
- **Hide product:** "Pistola de dardos (prototipo)" disappeared from the live catalog.
- **New product with photo:** "Lampara blanca" published. Pages CMS drops an empty price instead of writing `null`, which the validator accepts.
- **Deliberate duplicate name:** the deploy failed, the live site kept the previous version, and the issue "La página no se publicó" (#4) quoted the Spanish validator message. After the owner deleted the duplicate, the next deploy succeeded and #4 was closed.

**Learned:** the failure alert reaches GitHub (and the owner's e-mail), not Pages CMS, so an editor without a GitHub account will not see it. An e-mail alert for the editor can be added later if needed.

**Still open:** the GPS-stripping test with a real phone photo (the uploaded image was a PNG without metadata), real contact data, and hand-over to the editor.
