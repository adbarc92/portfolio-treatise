# Project Status — `alexanderdbarclay.com` (`adbarc92/portfolio-treatise`)

_History to 2026-12-15 is frozen in [Status-2026-12-15.md](Status-2026-12-15.md); do not edit it.
Doc map: [index.md](index.md). Planned work: [ROADMAP.md](ROADMAP.md) and
[work-graph.json](work-graph.json)._

## State summary

_Last updated: 2026-12-22, from `main` at `4e3a967` (#51)._

**Merged since 2026-12-15.** #43 trimmed this file. #45 added the roadmap and work graph. #47
added the public `README.md` (T-README). #48 added the external link gate (T-LINK), and #49 marked
both done. #53 swapped in a custom license. #50 rewrote the landing and `/writing/about` prose
against [voice-profile.md](voice-profile.md). #51 (OP-01) set the deploy commit's email to the
GitHub noreply address.

**License.** Standard MIT, `Copyright (c) 2026 Alex Barclay`. `chore/prelaunch-mit-and-status`
reverts #53 in `LICENSE`, `package.json` and the `package-lock.json` root entry.

**Deployment.** A merge to `main` deploys: `build-gate-deploy` runs tests, build, content and style
gates, then pushes `dist/` to `adbarc92.github.io`, whose `pages.yml` publishes. It authenticates
with `PAGES_DEPLOY_TOKEN`, set 2026-09-07, which lapses by 2027-09-07. Expiry fails at clone or push
as a 403, not at the "not set" guard. The workflow header calls it a classic PAT (`repo` +
`workflow`); older notes said fine-grained. Check which when rotating. `npm run deploy` is the
fallback.

**Link gate.** `npm run links` checks every external URL in `content/**/*.md` and `claims.yaml`
against the live web and exits 1 on a dead one. It runs on demand, not in CI. Hosts that block
bots (LinkedIn, X, npm's website and others) are reported as SKIPPED, never as passed.
`node scripts/link-gate.mjs --selftest` runs offline; `scripts/link-gate.test.mjs` runs under
`npm test`.

**Now: review every draft, then promote it.** Alex's rule (2026-10-28): every shipped item gets a
site entry and at least one post. 13 posts are `draft: true` and wait on Alex's editorial read
(D-ESSAYS). Live: Eidos, On the name Eidos, The limits of a gate.

| Draft | Before promoting |
|---|---|
| Tenzy, Hexy, Halyard, Command-Center, AppForge, Seven Deaths of the Meadow, reqdrive, ContextCurator | Alex's read |
| Poiesis | Alex's read, against the [Forms design note](plans/2026-10-08-forms-and-feature-docs-design.md) |
| mcp-browser-bridge | v1.2.3 ships (EXT-MCP); then rewrite the origin-check and "no gated release yet" lines |
| Fathomline | G0.1 ships (EXT-FATHOM); the draft's numbers predate the fixture change |
| The price of the ticket, The ladder problem | Voice pass and a source for every figure; not part of D-ESSAYS |

The live Eidos essay also has review edits; on 2026-12-15 they sat uncommitted on the root
checkout's `docs/eidos-essay-gaps`.

**Catalogue.** Fathomline, Own Ground and Tenzy are in the live `claims.yaml` (#42).
[`drafts/catalogue-additions.yaml`](drafts/catalogue-additions.yaml) holds AppForge and Seven
Deaths and is never built. To publish one, move it under `catalogue:` in `claims.yaml`, set
`draft: false`, and check each link by hand before flipping `verified` (T-VERIFY-CAT).

## Key invariants

- The gear/WebGL background was deliberately not ported; `/writing/*` has no background, and a
  redesign starts clean.
- `node:test` is the single test runner.
- Old `/writing/blog/*` URLs are soft redirects, never 301s; the feed is hand-built with guids
  pinned to those old URLs, so nothing republishes.
- A `draft: true` post stays out of every build, but a `draft: true` entry in `claims.yaml` still
  renders; that is why draft catalogue entries live in a separate file.

## Next steps

0. Review the 13 drafts with Alex (D-ESSAYS). The prose is Alex's: review and propose. Nothing
   flips to `draft: false` without G-PUBLISH.
1. Before launch, run `npm run links` and fix or record any dead link; then T-VERIFY-CAT (the 16
   `verified: false` claims, by hand).
2. Owner decisions: D-AUTHOR (`/writing/about` vs `/#author`), D-PHASE-E (sitemap).
3. Announce the site and the Eidos essay (D-ANNOUNCE, G-SOCIAL, T-ANNOUNCE), through LinkedIn's
   Post Inspector first.
4. Rotate `PAGES_DEPLOY_TOKEN` before 2027-09-07.
5. Still open: the rendered-page claims gate (unscheduled) and plates II–V (parked; only Halyard
   is drawn). Prune the `feat/shipped-projects` worktree if it is still there.

## Session log

_Recent entries; older ones are in the [archive](Status-2026-12-15.md). PRs #45–#53 are summarised
under "Merged since 2026-12-15" above._

### 2026-12-22 — License back to MIT, STATUS resynced

- `LICENSE` is the standard MIT text; `package.json` and the lockfile root say `MIT`. A repo-wide
  search finds no trace of #53's license. This file was resynced to `4e3a967`.

### 2026-12-15 — STATUS trimmed (#43)

- The 50,750 B file was archived verbatim to `Status-2026-12-15.md`, then this one was rewritten
  under 6 KB.
