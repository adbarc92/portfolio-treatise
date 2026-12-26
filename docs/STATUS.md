# Project Status — `alexanderdbarclay.com` (`adbarc92/portfolio-treatise`)

_Trimmed 2026-12-15 to stay under 6 KB. The full history to that date (cutover checks, hub notes,
known gaps, older next steps, every older session entry) is frozen in
[Status-2026-12-15.md](Status-2026-12-15.md); do not edit it. Doc map: [index.md](index.md)._

## State summary

_Last updated: 2026-12-15, synced to `origin/main` at `001979a`._

**Open PRs: none.** `main` is at `001979a` (#42, merged 2026-12-14), after #41 (`65e40c2`,
`AGENTS.md`), #40 (docs graph: router, index, state) and #39 (ContextCurator draft).

**Local worktrees.** `feat/shipped-projects` (`22b1138`, in `portfolio-treatise-wt/shipped-projects`)
has zero diff against `001979a`: it was squash-merged as #42, so the worktree can be pruned. The
root checkout is on `docs/eidos-essay-gaps` with uncommitted Eidos review edits; leave them alone.

**Deployment.** A merge to `main` deploys: `build-gate-deploy` builds, gates and pushes to
`adbarc92.github.io`, whose `pages.yml` publishes. It authenticates with `PAGES_DEPLOY_TOKEN`, a
fine-grained PAT set 2026-09-07 that expires within a year; expiry fails at clone or push as a
403, not at the "not set" guard. `npm run deploy` is the fallback.

**Now: review every draft, then promote it.** Alex's rule (2026-10-28): every shipped item gets a
site entry and at least one post. Nothing new is published: every post below is `draft: true`.

| Post | Before promoting |
|---|---|
| Tenzy, Hexy, Halyard, Command-Center, AppForge, Seven Deaths of the Meadow, reqdrive | Alex's read; open questions were answered 10-28 |
| ContextCurator (#39) | Alex's read |
| mcp-browser-bridge | mcp-browser-bridge#20 ships 1.2.3; then rewrite the origin-check and "no gated release yet" lines |
| Fathomline | Rewrite against what shipped; the draft's numbers predate the fixture change |
| The price of the ticket, The ladder problem, Poiesis | Older essay drafts; review with the rest |
| Eidos (live) | Review against the [Forms design note](plans/2026-10-08-forms-and-feature-docs-design.md); edits sit uncommitted on `docs/eidos-essay-gaps` |

**Catalogue.** #42 put Fathomline, Own Ground and Tenzy into the live `claims.yaml` and refreshed
Hexy. [`drafts/catalogue-additions.yaml`](drafts/catalogue-additions.yaml) still holds AppForge and
Seven Deaths and is never built. To publish one, move it under `catalogue:` in `claims.yaml`, set
`draft: false`, and check each link by hand before flipping `verified`.

## Key invariants

- The gear/WebGL background was deliberately not ported; `/writing/*` has no background, and a
  redesign starts clean.
- `node:test` is the single test runner.
- Old `/writing/blog/*` URLs are soft redirects, never 301s; the feed is hand-built with guids
  pinned to those old URLs, so nothing republishes.
- A `draft: true` post stays out of every build, but a `draft: true` entry in `claims.yaml` still
  renders; that is why draft catalogue entries live in a separate file.

## Next steps

0. Review and promote the drafts above with Alex. The prose is Alex's: review and propose.
1. Prune the `feat/shipped-projects` worktree.
2. Announce the site (where and when are undecided) and post the Eidos essay at
   `/writing/eidos-an-architecture-for-cheap-code`, through LinkedIn's Post Inspector first.
3. Check `PAGES_DEPLOY_TOKEN`'s expiry; it lapses by 2027-09-07 at the latest.
4. Still open: a link gate (and the rendered-page claims gate), the plates (only Halyard is
   drawn), and a top-level `README.md`. Older open items and known gaps are in the archive.

## Session log

_Last three entries; older ones are in the [archive](Status-2026-12-15.md)._

### 2026-12-25 — Surge B1 showcase polish, SEO/AEO, a11y, and audit gate (`feat/surge-b1-showcase`)

- Added `SeoHead.astro`, `seo.mjs` (JSON-LD), `discovery.mjs` (`robots.txt`, `llms.txt`), `favicon.svg`, `site-audit-gate.mjs` (CI + 12-canary selftest), skip link, `<main>`, heading hierarchy fixes, `.margin-note .faint` contrast fix, Halyard `<details>` table, and factual Catalogue/Colophon/`about.md` fixes. `og.png` + 3 essay cards confirmed already on v2 palette.

### 2026-12-15 — STATUS trimmed and synced to `main`

- The 50,750 B file was archived verbatim to `Status-2026-12-15.md`, then this one was rewritten
  under 6 KB and synced to `001979a`. [index.md](index.md) now lists the archive.

### 2026-12-14 — Catalogue update (#42)

- #42 (squash of `feat/shipped-projects`) added Fathomline, Own Ground and Tenzy to the catalogue
  and refreshed Hexy. Every post stays `draft: true`.
