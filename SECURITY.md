# Wild Inscription security

## What the site protects
- **Immutable catalog:** `products.js` freezes the products (`Object.freeze`). The cart stores only `id → quantity`, and the total is always recomputed from the catalog, never from what the page displays.
- **Input validation:**
  - name: letters only;
  - contact: an email in a strict format (no line breaks or double dots) or a phone number with 7–15 digits;
  - length limits on fields, and a maximum quantity of 50 per product.
- **Anti-XSS:** all content is inserted with `textContent`, never `innerHTML`.
- **CSP:** only the site's own scripts and styles run. There are no external connections and no forms that send data to third parties.
- **Anti-spam:** a honeypot field and a 30-second wait between orders.
- **External links:** `noopener noreferrer`, and no Referer header is sent.

## Important limitation
This is a static site, so a customer can modify the page in their browser's developer tools. For that reason, **the displayed price is only a reference and must be confirmed before producing or charging**. Verifying prices server-side would require a backend, for example a serverless function with its own catalog.

## Repository protection (configured on GitHub)
1. Enable two-factor authentication on the account.
2. Settings → Branches → add a rule for `main`: require pull requests, and block force-pushes and deletion.
3. Settings → Code security: enable secret scanning alerts and Dependabot.
4. Do not store keys or tokens in the repository (it is public).

## Tests
`node tests/catalogo.test.cjs` checks that the catalog is frozen and free of duplicates, that prices are integers, and that every photo exists.
