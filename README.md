# alexanderdbarclay.com

This repository is the source of [alexanderdbarclay.com](https://alexanderdbarclay.com), a static
site built with [Astro](https://astro.build/) (`output: "static"`). It serves two things:

- **The treatise at `/`**: a single long page (`src/pages/index.astro`). Its thesis, projects,
  catalogue, plates and claims all come from [`claims.yaml`](claims.yaml).
- **The essays under `/writing/`**: the hub at `/writing/`, essays at `/writing/<slug>`, filtered
  views (`/writing/essays`, `/writing/category/<id>`), the project catalogue
  (`/writing/projects/`), the Eidos documents (`/writing/eidos/`), `/writing/about`, and a
  hand-built `/writing/rss.xml` and `/writing/sitemap.xml`.
- **Crawler and answer-engine discovery**: `/robots.txt`, `/llms.txt` (generated from
  `claims.yaml` and published collections), `/favicon.svg`, and inline JSON-LD via
  `src/components/SeoHead.astro`.

Every claim on the site links to public evidence, and the build fails if that evidence is missing.

## Architecture

### Zero-React `/writing/` hub

`/writing/` is plain static HTML and CSS. It has no React, no islands and no client-side
hydration. Nothing under `src/` uses a `client:` directive, and no `/writing/*` page ships a
`<script>`.

- **Filtering happens at build time.** The hub, `/writing/essays` and `/writing/category/<id>` are
  one component (`src/components/WritingIndex.astro`) rendered with different subsets. The filter
  chips are ordinary links to prebuilt pages. That is why the React island the hub used to have
  could be retired.
- **Categories are a closed set** (`software`, `fiction`, `politics`, `meta`), defined in
  `src/content.config.ts`.
- **Old URLs still resolve.** `/writing/blog` and `/writing/blog/<slug>` are soft redirects
  (a meta refresh plus a canonical link) to `/writing/` and `/writing/<slug>`. GitHub Pages can't
  send a server-side 301, so this is the closest option.
- **RSS guids are pinned.** `/writing/rss.xml` is built by hand (`src/lib/feed.mjs`) so that every
  item's guid stays byte-for-byte `/writing/blog/<slug>` (`isPermaLink="false"`). Changing a guid
  would republish that post to every subscriber.

The treatise at `/` has a single small inline script, which uses `IntersectionObserver` to animate
the plates as they scroll into view. Without it, the plates still render.

### Content sources

| Source | What it holds |
|---|---|
| `content/blog/*.md` | Essays. Filenames carry a date prefix, which is removed from the slug. |
| `content/eidos/*.md` | The Eidos documents. Filenames carry an order prefix, which is removed from the slug. |
| `content/about.md` | `/writing/about` |
| `claims.yaml` | The treatise's prose, the projects and the catalogue, each with its claims and evidence links |

`src/content.config.ts` checks the frontmatter with Zod schemas during the build, so a malformed
content file can't be deployed.

**Drafts.** A post marked `draft: true` appears on the dev server and never in a build
(`src/lib/drafts.mjs`). Only an explicit `true` holds a post back. If the field is missing, the
post is published.

## Verification gates

Each gate is fail-closed: if it can't check, or finds nothing to check, it fails.

### Claims gate: `src/lib/claims.ts`

This gate runs inside `astro build`. It loads `claims.yaml`, and any violation throws
`claims gate: … — build fails`. The build fails when:

- `meta.thesis` is missing, or the epigraph has no text or no citation.
- `sections.plates_intro`, `sections.essays_intro`, `workshop` or `author` has no prose or no
  boolean `draft` flag.
- A **project** has no `id`, `name` or `meta_line`, has a `plate.status` other than `derived`,
  `placeholder` or `planned`, or has no `draft` flag or no explicit `not_yet` list (an empty list
  has to be written out).
- A **catalogue entry** has no `id`, `name` or `meta_line`, has a `source` other than `open` or
  `closed`, or is missing its `draft` flag, its public `href` and `href_label`, its `blurb`, its
  `tags` or its `not_yet` list. An entry that cites **no claims at all** also fails: a catalogue
  entry has to cite something public.
- Any **claim** has no `evidence.url`, no `evidence.label`, or no boolean `verified`.
- The citations don't match. Each `[^id]` marker in the prose has to name a real claim, and each
  claim has to be cited somewhere in the prose. For the workshop, each marker has to name one of
  the planned plates.

### Content gate: `scripts/content-gate.mjs`

This gate scans the **built output** in `dist/`. Its term lists are committed in the script and
are not secret. It exits 1 when:

- A **retracted claim** (`RETRACTED`) appears in any emitted text: `.html`, `.js`, `.css`, `.xml`,
  `.txt`, `.json`, `.svg` or `.webmanifest`.
- A **banned word** (`BANNED_VOCABULARY`) appears in reader-facing output (`.html`, `.xml`,
  `.txt`). Vendor bundles are skipped because library code uses some of these words as
  identifiers.
- The term list is empty, or `dist/` can't be read.

The matcher still catches a term that has been broken up with spaces, hyphens, underscores, soft
hyphens, zero-width characters or word joiners (`R-e-d-i-s`, `Fire<ZWSP>fox`). It also requires
word boundaries, so ordinary words like "rediscovered" don't trigger it. `--selftest` plants a
plain and a broken-up canary and fails unless the gate catches both.

### Style gate: `scripts/style-gate.mjs`

This gate also scans `dist/`, comparing the emitted markup with the emitted CSS (including inline
`<style>` blocks). It exits 1 when:

- A **class** used in an emitted page has no CSS rule anywhere. Astro's `astro-*` scope classes
  and the classes in `NOT_OURS` (for example Shiki's `line`) are exempt.
- A **custom property** referenced through `var(--…)` is never defined.
- `dist/` can't be read or contains no HTML. An empty scan counts as a failure.

Missing styles produce valid HTML and valid CSS, so nothing else catches them. `--selftest` plants a
page with an undefined class and an undefined token, and fails unless the gate reports both.

### Audit gate: `scripts/site-audit-gate.mjs`

Zero-dependency offline audit over `dist/`. Verifies internal links and `#fragment` targets,
`target="_blank"` `rel` safety, unique `<title>` / `<meta name="description">`, canonical URLs,
favicon, OpenGraph and Twitter metadata, JSON-LD parsing and URL resolution, WCAG heading/landmark/
label/contrast checks, zero client JS under `/writing/*`, discovery artifacts (`robots.txt`,
`llms.txt`, sitemaps, pinned RSS guids), PNG metadata chunks, and zero draft/path leaks. `--selftest`
plants 15 defect classes and 3 valid look-alikes in a temp fixture, and fails unless every check
catches its canary and leaves the look-alikes alone.

### External link gate: `scripts/link-gate.mjs`

On-demand live checker (`npm run links`) over external URLs in `content/**/*.md` and `claims.yaml`,
with bot-blocked hosts reported separately as skipped (never passed). Its `--selftest` runs offline
against a local loopback server.

Unit tests (`*.test.mjs` under `scripts/` and `src/`) cover the content-gate matcher, site audit
gate, link gate, JSON-LD and discovery builders, feed, slugs, writing index, and other helpers in
`src/lib/`.

## Local development

Requires Node 22 (the version CI uses) and npm.

```sh
npm ci
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Astro dev server. Drafts are visible here. |
| `npm run build` | Builds the site into `dist/`. Drafts are excluded, and the claims gate runs as part of the build. |
| `npm run preview` | Serves the built `dist/` locally. |
| `npm test` | Runs every `{scripts,src}/**/*.test.mjs` with `node --test`. |
| `npm run deploy` | Manually deploys from your machine (see below). |
| `npm run links` | Checks external URLs across `content/**/*.md` and `claims.yaml`. |
| `npm run audit` | Runs the offline SEO, JSON-LD, a11y, link, zero-JS, and OPSEC audit on `dist/`. |

To run the full check that CI runs before deploying:

```sh
npm test
npm run build
node scripts/content-gate.mjs --selftest
node scripts/content-gate.mjs
node scripts/style-gate.mjs --selftest
node scripts/style-gate.mjs
node scripts/site-audit-gate.mjs --selftest
node scripts/site-audit-gate.mjs
```

Both output gates read `dist/`, so build first.

## Deployment

> **Merging to `main` deploys to alexanderdbarclay.com.**

The `build-gate-deploy` workflow (`.github/workflows/deploy.yml`) runs on every push to `main`. It
runs `npm ci`, `npm test`, `npm run build` (which includes the claims gate), and both output gates
with their self-tests. If every step passes, it replaces the contents of the public GitHub Pages
repository with the gated `dist/`, keeping the existing `CNAME`. If the gated output hasn't changed
(for example after a docs-only merge), nothing is pushed.

So:

- **Draft and review PRs stay unmerged until they're ready to publish.** Merging a PR publishes
  it.
- **Changing a post or catalogue entry to `draft: false` publishes it** as soon as that change
  reaches `main`.
- The workflow runs only on `main` and doesn't check pull requests, so run the gates above locally
  before opening one.

`npm run deploy` (`scripts/deploy-local.mjs`) is the manual route. It runs the build and both
output gates (with their self-tests) in the same order as CI, stops before touching anything if
one fails, and then pushes `dist/` to the Pages repository using the GitHub CLI. It needs push
access to that repository, and it publishes immediately with no review.

## Repository layout

```
claims.yaml            treatise prose, projects, catalogue, claims and evidence
content/               essays (blog/), Eidos documents (eidos/), about.md
src/pages/index.astro  the treatise at /
src/pages/writing/     the /writing/ hub, essays, projects, Eidos, RSS and sitemap
src/components/        Astro components (WritingIndex, plates, …)
src/lib/               claims gate, feed, slugs, drafts, site helpers, with their tests
scripts/               content gate, style gate, share cards, manual deploy
deploy-target/         the Pages workflow copied into the deploy target
docs/                  roadmap and project documentation
```
