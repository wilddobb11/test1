# Catalog editing without code: design

Date: 2026-11-30
Status: owner answered the open questions and approved the builder's calls; awaiting final sign-off

## Intent

The Wild Inscription site (static HTML/CSS/JS on GitHub Pages, repo `wilddobb11/test1`) shows a gallery of 3D-printed products, builds orders that go out by WhatsApp or email, and lists contact details. Today the catalog lives in `products.js` and the contact data in the `CONFIG` block of `script.js`. Only someone comfortable editing JavaScript can update either.

The owner expects the catalog and site updates to be done by **another person who does not know how to program**. The catalog changes often. That person needs to add, edit, hide and remove products and their photos, and fix the contact data, through forms. They must never touch code, and a mistake on their part must not take the site down.

## Goals

- A non-programmer can, from a browser and without a GitHub account:
  - add, edit, reorder, hide and delete products, including uploading photos;
  - edit the contact data (WhatsApp, email, Instagram, city).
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
- A price-quote calculator.
- Changing what customers see: the current fields, including weight and print time, keep rendering as they do now.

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

### Builder's calls (made by Claude, approved by the owner)

- **Data files:**
  - `data/products.json`: a top-level array, edited as a Pages CMS `type: file` with `list: true`.
  - `data/settings.json`: an object holding the contact fields.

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

  The cleanup commit triggers the workflow again. That second run finds nothing to clean, makes no commit, and deploys, so the workflow does not loop. The cleanup commit touches only image files and keeps their names, so it does not conflict with the editor's next edit to `data/products.json`.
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
  - the contact fields are well formed (WhatsApp digits only, valid email, Instagram handle without `@`).
- **Image paths:** product images are stored in `img/`. GitHub Pages serves the site under `/test1/` today, so paths written into the JSON must work under a sub-path, which means no leading `/`. If Pages CMS insists on writing a leading slash, `script.js` normalizes it.
- **Editor language:** the Pages CMS labels and a one-page editor guide (`docs/editor-guide.md`) are in Spanish. This content is for a Spanish-speaking non-programmer, so it falls under the project's customer-facing-Spanish exception.
- **Simplification:** the honeypot and 30-second cooldown are removed while `script.js` is being reworked. The form sends nothing to a server, so they protect nothing, and the cooldown currently locks users out when a popup blocker stops WhatsApp from opening. SECURITY.md and the security-invariants section of CLAUDE.md (which currently call both deliberate) are updated to match.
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
