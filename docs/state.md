<!-- graph:state -->
# State

What survives between sessions. Read at the start of a session, append at the end.
All entries are taken from [STATUS.md](STATUS.md) (last updated 2026-12-15) and, for planned work, [ROADMAP.md](ROADMAP.md).

## Current

- Consolidation, `/writing/` hub and automatic CI deploy are done and live; see [STATUS.md](STATUS.md).
- #39–#43 and #45 are merged to `main`; no open PRs. Every new post is `draft: true`; reviewing and promoting them with Alex is the live task.
- Fathomline, Own Ground and Tenzy are in the live `claims.yaml` (#42), and Hexy was refreshed; AppForge and Seven Deaths stay in `drafts/catalogue-additions.yaml`.
- The Fathomline draft still needs rewriting against what shipped; its numbers predate the fixture change. The rewrite (`T-FATHOM-POST`) waits on Fathomline G0.1 (`EXT-FATHOM`).
- [ROADMAP.md](ROADMAP.md) and [work-graph.json](work-graph.json) (#45) track the Work-Org v2 tasks; if they disagree, the JSON wins.

## Decisions

- Astro absorbed the writing site; `node:test` stays the single runner; the gear background was not ported ([STATUS.md](STATUS.md)).
- Old `/writing/blog/*` URLs are soft redirects, not 301s; the feed is hand-built to keep guids ([hub design](plans/2026-08-30-writing-hub-design.md)).
- Eidos Forms and feature docs relationship agreed 2026-10-08 ([design note](plans/2026-10-08-forms-and-feature-docs-design.md)).

## Dead ends

- Animated gear/WebGL background: not ported, not restored ([STATUS.md](STATUS.md), [v2 design](plans/2026-08-30-writing-design-system-v2-design.md)).

## Open

- Review all essays and drafts, then promote; announce the site; post the Eidos essay ([STATUS.md](STATUS.md) next steps).
- Link gate, rendered-page claims gate and a top-level `README.md` are not built; only Halyard's plate is drawn; `PAGES_DEPLOY_TOKEN` expires by 2027-09-07.
