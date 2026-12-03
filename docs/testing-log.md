# Testing log

A dated record of the testing done on the site: what was run, what it found, what was fixed and what is still open. The plan and priorities live in [testing-plan.md](testing-plan.md). Append a new entry whenever a round of testing is done.

## 2026-12-01: pre-existing coverage (before this log)

- Unit tests (`node --test`, 33 tests): cart totals, catalog normalization and slugs, WhatsApp message, social links, data validation, build output, static server, entry-point detection.
- Static checks: ESLint, Prettier, `tsc` over JSDoc types, data validation (`npm run check`).
- Manual deploy-failure drill on the live site: price edit, hiding a product, new product with photo, and a duplicate name that blocked the deploy and opened the issue "La página no se publicó" (see the design spec's Brainstorming record).

## 2026-12-03: first review and Playwright suite (PR #14, merged)

**Method:** read the whole repository, wrote a prioritized plan, then added a dev-only Playwright suite (desktop Chrome and Pixel 7 emulation, static server on port 8123).

**Result:** 68 e2e tests passing, 33 unit tests passing.

| Area | What is checked | Result |
|---|---|---|
| Gallery | every visible product renders, hidden ones do not; category chips filter and reset; images decode; unpriced products read "Consultar precio"; no console errors or failed requests | Pass |
| Cart | badge, list and total update; minus removes the line at zero; quantity capped at 50; unpriced items shown as "a cotizar" | Pass |
| Checkout | empty order shows a hint and opens nothing; the `wa.me` link carries the real number and the full message (items, notes, accents, emoji, line breaks); notes alone start a chat | Pass |
| Large cart | all 41 products at quantity 50 plus 500-character notes gives a 5,443-character link | Pass (limit asserted at 8,000); real WhatsApp limit unknown |
| Lightbox | open, step, wrap; close with button, Escape and backdrop; focus returns to the opener; arrows hidden for one photo; Tab stays inside | Pass |
| Resilience | banner on missing `products.json`, missing `settings.json` and invalid JSON; empty catalog; settings without socials; Slow-3G load | Pass |
| Security | hostile product names render as text and execute nothing; CSP present and blocks inline script | Pass |
| Layout | no horizontal overflow at 320, 360, 390, 768 and 1280 px | Pass |
| Anchors | section headings are not hidden under the sticky nav | Passed at 412 px on Windows; failed later on narrow screens (see the 2026-12-03 CI entry) |

**Bugs found and fixed:**

1. Contrast of white text on the accent colour was 4.23:1 (needs 4.5:1). Fixed with `--accent-strong` (5.7:1).
2. Phone tap targets were 23 to 36 px (chips, card buttons, cart buttons, nav links). Fixed to at least 44 px.

## 2026-12-03: accessibility, performance and tooling (PR pending)

**Method:** web research of common e-commerce, Playwright, axe and Lighthouse CI practices, then implementation.

**Result:** 80 e2e tests passing, 35 unit tests passing, `npm audit` reports 0 vulnerabilities, `npx lhci autorun` passes its assertions.

| Area | What is checked | Result |
|---|---|---|
| Accessibility | axe with WCAG 2.2 A and AA tags on the home page, with a filled cart and with the lightbox open; axe best-practice rules (serious and critical only) | Pass after fix |
| Keyboard | a full order using only the keyboard; focus indicator on tabbed elements | Pass |
| Layout shift | CLS under 0.1 while data loads on a throttled connection | Pass after fix |
| Lighthouse (mobile, local) | accessibility 100, best practices 100, SEO 100; performance below 90 before the CLS fix | Pass after fix |
| Lighthouse budgets | categories at 0.9 or more (accessibility 0.95), CLS at most 0.1, LCP at most 2.5 s, TBT at most 200 ms (`lighthouserc.json`) | Pass |
| Lint rules | `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `eval` are banned; a probe file confirmed the rule fires | Pass |
| Unit | `formatCOP` | Pass |

**Bugs found and fixed:**

1. Mobile cumulative layout shift was 0.90 (limit 0.1). The social icons were added after the data loaded, so the nav grew by 22 px and pushed the page down. Now 0.055.
2. Thumbnails of multi-photo products had an accessible name that did not contain the visible "N fotos" badge (WCAG 2.5.3). The label now includes it.

**Research notes:**

- WhatsApp documents no length limit for the `text` parameter of `wa.me` links. A third-party tool claims about 1,000 characters; this is unverified.
- Automated axe scans do not catch focus management or screen reader behaviour; the keyboard tests cover the first, the second stays manual.

**Not yet verified in the real pipeline:** the new `Quality` workflow (`.github/workflows/quality.yml`) has only been exercised locally. It needs the `workflow` token scope to be pushed, then its first run on a pull request.

## 2026-12-03: first CI run of the Quality workflow (PR #15)

**Result:** `audit` and `lighthouse` passed; `e2e` failed 1 of 82 tests on the Linux runner.

**Bug found and fixed:** on phones the section heading was hidden under the sticky nav after clicking a nav link. The nav wraps to three rows (about 141 px) at 320 to 390 px, but `scroll-padding-top` was 70 px. The test had passed locally because it ran at 412 px on Windows fonts. Fixed with `scroll-padding-top: 110px` under 760 px, and the test now runs at 320, 360 and 390 px for all three nav links (it reproduces the bug locally).

**Lesson:** a test that passes on one machine and viewport proves little for layout. CI on a different OS caught what local runs did not; keep layout tests at several widths.

**After the fix:** 84 e2e tests passing.

## 2026-12-03: full code re-review and gap filling (PR pending)

**Method:** re-read every source file, script, workflow, the CMS config and the docs, listed what was still untested, and filled the gaps. ImageMagick and Node were installed in WSL (Ubuntu) to run the Linux-only photo test locally.

**Result:** 42 unit tests (2 skip without ImageMagick on Windows, all run on Linux), 240 e2e tests passing across five browser profiles (10 skipped by design), lint, format and types clean.

| Area | What is checked | Result |
|---|---|---|
| Browsers | the full e2e suite on Chromium, Firefox, WebKit (Safari engine), Pixel 7 and iPhone 14 profiles | Pass (CDP-only tests run on Chromium only) |
| Photo cleanup | `clean-images.sh` on a JPEG with injected GPS EXIF: metadata removed, long side 1600 px, no upscaling, spaces and `.JPG` handled, idempotent | Pass on Linux |
| Image hygiene | every catalog photo has no EXIF or XMP, long side at most 1600 px, at most 400 KB, and none is unused | Pass after fix |
| Public URL | canonical, `og:url`, `og:image`, `twitter:image`, sitemap and robots agree | Pass |
| Page integrity | every local reference in `index.html` exists and responds 200; hash links have targets; ids are unique; `lang` is `es` | Pass |
| Links | external links use `noopener noreferrer`, only https or mailto; social icons appear in nav, contact and footer; contact cards use the configured data | Pass |
| Secrets | regex scan of the whole git history for tokens, keys and private keys | Nothing found |
| Node versions | `npm run check` on Node 22 and 24 in CI | Configured, first run on this PR |

**Fixed:** `Lampara blanca` used a 795 KB PNG while every other photo is a JPEG of about 100 KB. It is now `img/lampara-blanca-1.jpg` (108 KB).

**Added:** Dependabot (npm and GitHub Actions, weekly, grouped), and the Node 20 deprecation notices were removed by moving `actions/checkout` and `actions/setup-node` to v7 in both workflows. The Pages actions in `deploy.yml` are left for Dependabot to propose.

**Not covered, by design:** `js/dom.js` and the UI modules have no unit tests because they need a DOM; the e2e suite exercises them in real browsers instead.

## 2026-12-03: post-merge verification of the live site

**Method:** after merging PR #16, checked the Deploy run, the published files and ran the e2e suite against the real site (`BASE_URL=https://wilddobb11.github.io/wild-inscription/ npm run test:e2e:live`, Chromium desktop and iPhone 14 profile).

**Result:** Deploy succeeded (build and deploy jobs, no Node 20 notices). The live site serves the new photo (108 KB), returns 404 for the removed PNG and ships the new CSS. 95 of 96 live tests passed; the one failure (invalid-JSON banner on the iPhone profile) hung once and then passed 3 of 3 repeats, so it is an intermittent WebKit-over-network hiccup, not a site bug.

**Harness bug fixed:** the tests used `goto("/")`, which ignores the `/wild-inscription/` base path of GitHub Pages and made every live test fail. They now use relative URLs, and `playwright.config.js` accepts `BASE_URL`.

## How to reproduce

```bash
npm ci
npm run check            # data, lint, format, types, unit tests (photo-cleanup test needs ImageMagick)
npx playwright install chromium firefox webkit   # first time only
npm run test:e2e         # browser tests, desktop and mobile
npm run test:lighthouse  # build, then Lighthouse CI budgets
BASE_URL=https://wilddobb11.github.io/wild-inscription/ npm run test:e2e:live   # smoke test of the published site
```
