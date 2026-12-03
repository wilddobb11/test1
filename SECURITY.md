# Wild Inscription security

## What the site protects
- **Anti-XSS:** the DOM is built only through `buildElement()` or `textContent`, never `innerHTML`. Data from the JSON files is treated as untrusted text.
- **Catalog-based totals:** the cart stores only `id → quantity`, and the total is always recomputed from the prepared catalog, never from what the page displays. Hidden products are removed from the deployed JSON and cannot be added to the cart.
- **Limits:** a maximum quantity of 50 per product, and the order notes have control characters stripped and a 500-character limit.
- **CSP:** `default-src 'none'` with scripts, styles and images from `'self'`, plus `connect-src 'self'` for loading the JSON files, `form-action 'none'`, `base-uri 'none'` and `object-src 'none'`. There are no third-party origins.
- **External links:** `noopener noreferrer`.
- **Validated data:** `npm run validate` rejects malformed products and settings (WhatsApp digits, email, social handles, image paths, duplicate slugs) before anything is deployed.

The name, email and phone validation, the honeypot field and the 30-second cooldown were removed on purpose: checkout is WhatsApp-only and the page sends nothing to a server, so they protected nothing.

## Important limitation
This is a static site, so a customer can modify the page in their browser's developer tools. For that reason, **the displayed price is only a reference and must be confirmed before producing or charging** (the WhatsApp conversation is where that happens). Verifying prices server-side would require a backend.

## Photo metadata
Uploaded photos can carry GPS location and camera data. The deploy workflow auto-orients every photo, strips all metadata, limits the long side to 1600 px and recompresses it, then commits the cleaned file with the same name, so the current files and the published site contain no metadata.

**Git-history caveat:** the original upload commit stays in the repository history (the repo is public), metadata included. Cleanup does not remove it, and history is not rewritten. Editors should turn off camera location before taking photos (see the editor guide).

## Hosting caveat (pre-launch)
The pre-launch runs on GitHub Pages, whose terms disallow sites primarily meant for commercial transactions. The owner accepts that risk for a short period; hosting moves to Cloudflare Pages at launch. GitHub Pages also cannot send real HTTP security headers, so the CSP is a `<meta>` tag (which cannot enforce `frame-ancestors`).

## Repository protection (configured on GitHub)
1. Enable two-factor authentication on the account.
2. Enable secret scanning alerts and Dependabot under Settings → Code security.
3. Do not store keys or tokens in the repository (it is public).
4. If `main` later requires pull requests, add the Pages CMS GitHub App to the bypass list, or the editor cannot save.

## Tests
`npm run check` runs ESLint, Prettier, the TypeScript check, the unit tests and the data validation. Lint, format and type errors block a deploy just like data errors. ESLint also bans `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `eval`, and a unit test fails if any published photo still carries EXIF or XMP metadata.

Pull requests additionally run the Quality workflow: browser tests on Chromium, Firefox and WebKit, Lighthouse budgets, `npm audit` and the checks on Node 22 and 24. See `docs/testing-plan.md` and `docs/testing-log.md`.
