# Catalog editing without code, and WhatsApp checkout: design

Date: 2026-11-30 (updated 2026-12-01)
Status: approved by the owner on 2026-12-01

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

- **Static hosting:** GitHub Pages, no server code.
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
