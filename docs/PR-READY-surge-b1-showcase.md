# PR-READY — `feat/surge-b1-showcase` (`portfolio-treatise`)

**Status:** `LOCAL-CI GREEN · READY FOR COORDINATOR SHIP-TRAIN REVIEW`
**Repo:** `adbarc92/portfolio-treatise`
**Branch:** `feat/surge-b1-showcase` (base `origin/main` @ `c736be0`)

## Summary of Changes
1. **Shared SEO, Social, and Structured Data (`SeoHead.astro`, `src/lib/seo.mjs`, `public/favicon.svg`)**
   - Consolidated duplicated `<head>` tags from `src/pages/index.astro` and `src/layouts/Writing.astro` into `src/components/SeoHead.astro`.
   - Added `/favicon.svg` (monochrome engraved mark matching `#151110` / `#E3D9C6`), `theme-color`, `referrer`, `og:locale`, `og:image:width`/`height`/`alt`, `twitter:*`, and `article:*` tags.
   - Added unit-tested JSON-LD `@graph` builders (`Person`, `WebSite`, `WebPage` + `ItemList`, `ProfilePage`, `CollectionPage`, `BlogPosting`, `SoftwareSourceCode` for open repos / `CreativeWork` for closed work, `TechArticle`, `BreadcrumbList`) with script-breakout escaping (`\u003c`, `\u003e`, `\u0026`, `\u2028`, `\u2029`).
   - Added distinct `DESCRIPTIONS.about` (fixed duplicate description shared with `/writing/`).
2. **Crawler & Answer-Engine Discovery (`src/lib/discovery.mjs`, `src/pages/robots.txt.ts`, `src/pages/llms.txt.ts`)**
   - Generated `/robots.txt` pointing to both `/sitemap-index.xml` and `/writing/sitemap.xml`.
   - Generated `/llms.txt` directly from `claims.yaml` and published `blog` / `eidos` collections (zero drafts, explicit note that `claims.yaml` links stay `verified: false` until checked by hand).
3. **Accessibility, Mobile Polish, and Visual Parity**
   - Added `.skip-link` + `<main id="main-content">` landmark on `/` and `/writing/*`, `aria-label` on `nav.contents` and `nav.sidebar`, and `scroll-margin-top` for anchor jumps.
   - Fixed heading hierarchy across every non-redirect page (`/` `h1 -> h2 -> h3`; single `<h1>` restored on `/writing/`, `/writing/about`, `/writing/essays`, `/writing/category/[id]`, `/writing/projects`, `/writing/eidos`; `/writing/about` moved onto the v2 `body-grid` with editorial margin note).
   - Fixed `.margin-note .faint` contrast from `--plate-line-faint` (border token, ~2.1:1) to `--bone-muted` (5.16:1 text token) without adding colors.
   - Added mobile spacing adjustments (`<= 640px`), wrapped `nav.contents` line-height, and a native HTML zero-JS `<details>` state/transition table on Plate I (`HalyardPlate.astro`) derived from `src/data/plates/halyard.json`.
   - Removed duplicate inner `<div class="page">` wrappers and dead `style="--page-width: 60rem"` on `eidos/[slug].astro`.
4. **Factual Accuracy & Credibility Fixes (zero fabricated metrics; all 16 claims kept `verified: false`)**
   - Catalogue intro (`src/pages/index.astro`): replaced `"found a buyer"` with wording accurate for both open-source repos (Fathomline, Portfolio Site) and closed products/services.
   - Colophon (`src/pages/index.astro`): changed `"LAST VERIFIED"` to `"BUILT"`, listed actual CI gates (`CLAIMS`, `CONTENT`, `STYLE`, `AUDIT`), and clarified the plate check validates the extracted definition snapshot.
   - `content/about.md`: clarified `"Planned essays apply the same standard to political economy"` (0 political economy essays published yet).
   - Visual check of `public/writing/images/og.png` and all 3 essay PNGs confirmed they are already rendered in the v2 palette with the current thesis (`docs/work-graph.json` `G-SOCIAL` note is stale).
5. **Deterministic Offline Audit Gate (`scripts/site-audit-gate.mjs` + `.test.mjs` + CI)**
   - Zero-dep Node 22 gate wired into `package.json` (`npm run audit`) and `.github/workflows/deploy.yml`.
   - Checks internal links/`#fragment`, `target="_blank"` `rel`, unique title/description, canonical, favicon, OG/Twitter tags, JSON-LD parsing/URL resolution, single `<h1>`, heading order, skip link, `<main>`, `nav[aria-label]`, `svg`/`img` labels, WCAG token contrast, zero client JS under `/writing/*`, discovery artifacts, pinned RSS guids (`/writing/blog/<slug>`), draft leaks, OPSEC paths, `.map`/`.env`, PNG metadata chunks, and HTTPS-only external links.
   - Verified red-to-green: caught **263 failures across 19 pages** on the current live `adbarc92.github.io` snapshot (`c6e99c4`), then passed **0 failures across 19 pages** on this branch's `dist/`.

## Verification Evidence (Fresh After Final Code Edit)
- `npm test`: **146/146 PASS** (0 failed, exit 0)
- `astro build`: **19 page(s) built cleanly** (exit 0; used temporary gitignored `.astro/sandbox-build.config.mjs` with `vite.resolve.preserveSymlinks: true` inside sandbox due to Windows AppContainer `fs.realpathSync.native` `EPERM`)
- `node scripts/content-gate.mjs --selftest && node scripts/content-gate.mjs`: **clean** (4 retracted, 6 banned; exit 0)
- `node scripts/style-gate.mjs --selftest && node scripts/style-gate.mjs`: **clean** (exit 0)
- `node scripts/site-audit-gate.mjs --selftest && node scripts/site-audit-gate.mjs`: **selftest 12/12 canaries caught; 19 pages clean** (16 claims remain `verified: false`; exit 0)
- `node scripts/link-gate.mjs --selftest`: **passed** (exit 0)
- `site-audit-gate.mjs` on live `adbarc92.github.io` (`origin/main` @ `c6e99c4`): **263 failures caught across 19 pages** (baseline proof)
- Constraints kept: zero drafts flipped (`K1`), RSS guids byte-for-byte pinned (`K2`), root checkout untouched (`K3`), public-safe files only (`K4`).

## Cross-Repo & Parallel Branch Notes
- **`adbarc92.github.io` deploy-target guard:** `adbarc92.github.io` `origin/main` (`c6e99c4`, `deploy: treatise 4e3a967`) is wiped and replaced by `build-gate-deploy` on every merge to `portfolio-treatise` `main`. Do **not** merge `adbarc92.github.io`'s `feat/surge-b1-showcase` directly into `origin/main`; merge this `portfolio-treatise` PR instead and let CI deploy it. (Note: `CNAME` is not committed in `adbarc92.github.io` `origin/main`; confirm custom domain settings stay intact on GitHub Pages.)
- **Parallel branch `feat/w3-polish-l4` (`69b106a`):** Non-overlapping focus (`w3-polish-l4` holds `claims-validate.mjs`, `internal-link-gate.mjs`, `SECURITY.md`, Atlas v2). Rebase/combine in Ship-Train as desired; no shared new filenames.

## Open Decisions for Owner
- `--oxblood` (`#8C3B32`) on `#151110` measures 2.49:1 on `.section-label .num` and `.draft-badge` (left untouched to respect `DESIGN-SYSTEM.md` §1.1 color lock).
- `D-PHASE-E`: `/writing/sitemap.xml` still lists `/writing/blog` soft redirect until owner approves removal.
- `T-VERIFY-CAT`: Manually verify the 16 `verified: false` claims in `claims.yaml` (offline sprint cannot verify live external URLs).
- Astro emitted a pre-existing glob-loader warning on `content/about.md` duplicate id `"about"` during `astro sync`; harmless to output.
- Verify `site/CNAME` and GitHub Pages custom-domain configuration when reviewing `adbarc92.github.io`.
