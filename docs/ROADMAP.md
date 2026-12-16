# Roadmap — `alexanderdbarclay.com`

_Built from `725e4db` on 2026-12-15. [work-graph.json](work-graph.json) is the machine-readable
source; if the two disagree, the JSON wins and this file is rewritten. Live state is in
[STATUS.md](STATUS.md)._

## How to read this

- **Modes.** `autonomous`: an agent does it alone and stops at an open PR. `remote-decision`: the
  owner answers a card from a phone. `computer-only`: the owner has to be at a computer (browser,
  deploy, posting). `waiting`: blocked on another repo.
- **Hard deps block, soft deps only order.** A soft dep never holds a node back.
- **Nothing merges without the owner.** A merge to `main` is a live deploy (K1).

## Constraints

| ID | Rule | Learned from |
|---|---|---|
| K1 | A merge to `main` deploys live. Agents open PRs and never merge. Flipping `draft: false` publishes, so that task is `undo: hard` and hard-depends on `G-PUBLISH`. | STATUS.md, Deployment; CI deploys since 2026-09-07 |
| K2 | Every HTML/CSS change passes `node scripts/style-gate.mjs` over `dist/`. RSS guids stay pinned byte-for-byte to `/writing/blog/<slug>`. | #25 (style gate), #14 (hand-built feed) |
| K3 | Autonomous work runs in sibling worktrees off `origin/main`. The root checkout and its uncommitted Eidos edits stay untouched. | STATUS.md, Local worktrees |
| K4 | Everything here is public: no private repo names, private scoring data, local-only files or non-public personal data. | The repo is the site's public source |

## Wave 1 — ready now

| Node | Mode | Size | What | Writes |
|---|---|---|---|---|
| `T-LINK` | autonomous | M, cheap | External link gate. Offline `--selftest` fails red on a planted broken URL; its test runs under `npm test`. | `scripts/link-gate.mjs`, `scripts/link-gate.test.mjs`, `package.json` |
| `T-README` | autonomous | S, cheap | Public `README.md`: the Astro site, the zero-React `/writing/` hub, the claims, content and style gates, local commands. | `README.md` |
| `D-AUTHOR` | remote-decision | — | Keep `/writing/about` separate, or fold it into `/#author`. | — |
| `D-PHASE-E` | remote-decision | — | Drop `/writing/blog` from `/writing/sitemap.xml`. | — |
| `D-ESSAYS` | remote-decision | — | Which drafts clear for publishing. | — |
| `T-VERIFY-CAT` | computer-only | S, wide | Hand-check the 16 `verified: false` claims, stage AppForge and Seven Deaths in `claims.yaml` (PR open, not merged), and look at `/writing/about` and the page foot in a browser. | `claims.yaml`, `docs/drafts/catalogue-additions.yaml` |
| `EXT-FATHOM` | waiting | — | Fathomline G0.1 tagged with its first result. | — |
| `EXT-MCP` | waiting | — | `mcp-browser-bridge` v1.2.3 released (#20 there). | — |

## Wave 2 — unblocked by wave 1

| Node | Mode | Hard dep | What | Writes |
|---|---|---|---|---|
| `T-V2` | autonomous, M, wide | `D-AUTHOR` | Port the Eidos document pages and, under option A, `/writing/about` to the v2 body grid. | `src/pages/writing/eidos/`, `src/pages/writing/about.astro`, `src/styles/` |
| `T-SITEMAP` | autonomous, S, cheap | `D-PHASE-E` | Remove `/writing/blog` from the sitemap; redirect pages and RSS guids unchanged. | `src/pages/writing/sitemap.xml.ts`, `src/lib/` |
| `T-FATHOM-POST` | autonomous, S, cheap | `EXT-FATHOM` | Rewrite the draft against the shipped G0.1; keep `draft: true`. | `content/blog/2026-11-09-fathomline-ten-out-of-ten-is-not-enough.md` |
| `T-MCP-POST` | autonomous, S, cheap | `EXT-MCP` | Update the origin-check and release lines for v1.2.3; keep `draft: true`. | `content/blog/2026-10-28-mcp-browser-bridge-eleven-tools-and-no-more.md` |
| `G-PUBLISH` | remote-decision gate | `D-ESSAYS` | Owner signs off the `draft: false` PR. | `outside:alexanderdbarclay-com-publish` |

## Wave 3+ — publish, then announce

| Node | Mode | Deps | What | Undo |
|---|---|---|---|---|
| `T-PROMOTE` | computer-only (`prod-deploy`, `web-ui`) | hard `G-PUBLISH`; soft `T-VERIFY-CAT`, `T-FATHOM-POST`, `T-MCP-POST` | Flip `draft: false` on the approved posts, merge, check live URLs and RSS guids. | **hard** |
| `D-ANNOUNCE` | remote-decision | soft `T-PROMOTE` | Where to announce, and the order relative to the Eidos post. | — |
| `G-SOCIAL` | computer-only gate (`external-send`, `web-ui`) | hard `D-ANNOUNCE` | Approve the final copy and the LinkedIn OG card preview. | — |
| `T-ANNOUNCE` | computer-only (`external-send`, `web-ui`) | hard `G-SOCIAL` | Run Post Inspector, then post the site and Eidos announcement. | **hard** |

**Critical path:** `D-ESSAYS` → `G-PUBLISH` → `T-PROMOTE` → `D-ANNOUNCE` → `G-SOCIAL` → `T-ANNOUNCE`.
Of these, only `T-PROMOTE` and `T-ANNOUNCE` change anything outside this repo's PRs.

`T-PROMOTE` lists only the ten posts ready today: the eight shipped-item drafts plus Eidos and
Poiesis. The Fathomline and `mcp-browser-bridge` posts go in a follow-up promotion once their
rewrites land and are read. That is why `T-PROMOTE` never waits on another repo and never writes
a file that `T-FATHOM-POST` or `T-MCP-POST` writes.

```mermaid
graph LR
  D_AUTHOR["D-AUTHOR"] --> T_V2["T-V2"]
  D_PHASE_E["D-PHASE-E"] --> T_SITEMAP["T-SITEMAP"]
  EXT_FATHOM["EXT-FATHOM"] --> T_FATHOM_POST["T-FATHOM-POST"]
  EXT_MCP["EXT-MCP"] --> T_MCP_POST["T-MCP-POST"]
  D_ESSAYS["D-ESSAYS"] --> G_PUBLISH["G-PUBLISH"]
  G_PUBLISH --> T_PROMOTE["T-PROMOTE"]
  T_VERIFY_CAT["T-VERIFY-CAT"] -.-> T_PROMOTE
  T_FATHOM_POST -.-> T_PROMOTE
  T_MCP_POST -.-> T_PROMOTE
  T_PROMOTE -.-> D_ANNOUNCE["D-ANNOUNCE"]
  D_ANNOUNCE --> G_SOCIAL["G-SOCIAL"]
  G_SOCIAL --> T_ANNOUNCE["T-ANNOUNCE"]
  T_LINK["T-LINK"]
  T_README["T-README"]
```

_Solid arrows are hard deps; dotted arrows are soft._

## Decision cards

Each card defaults to **A**. The full open questions are on each node in the JSON.

| Card | A (default) | B | Blast radius |
|---|---|---|---|
| `D-AUTHOR` | Keep `/writing/about`: restore its heading, port it in `T-V2`. | Fold it into `/#author`: the page becomes a soft redirect and the foot link goes (follow-up in `src/layouts/Writing.astro`). | One page plus the foot of every `/writing/*` page |
| `D-PHASE-E` | Drop `/writing/blog` from the sitemap now. Redirect pages have been live since #14 (late August 2026). | Wait for Search Console to show the new URLs indexed. | One sitemap line, crawlers only |
| `D-ESSAYS` | Approve post by post; the rest stay `draft: true` with a note on what blocks each. | Hold everything until the Fathomline and MCP rewrites land, then publish one batch. | Which posts go live |
| `G-PUBLISH` | Sign off: `T-PROMOTE` flips and merges. | Hold: nothing merges. | live-site |
| `D-ANNOUNCE` | Two posts: the site first, the Eidos essay on its own after. | One combined post. | Public posts under the owner's name |
| `G-SOCIAL` | Approve the copy and card as previewed. | Refresh the share card (still the pre-v2 palette) or the copy first. | Public posts; deleting does not unsend |

`D-ESSAYS` also asks whether to keep the drafted dates or re-date posts to the publish day. Slugs
drop the date, so URLs are unaffected either way.

## Write ownership

Every path is claimed by one open node, or by nodes a dep chain already orders. `D-*`, `EXT-*`
and `G-SOCIAL` write nothing.

| Path | Node |
|---|---|
| `scripts/link-gate.mjs`, `scripts/link-gate.test.mjs`, `package.json` | `T-LINK` |
| `README.md` | `T-README` |
| `claims.yaml`, `docs/drafts/catalogue-additions.yaml` | `T-VERIFY-CAT` |
| `src/pages/writing/eidos/`, `src/pages/writing/about.astro`, `src/styles/` | `T-V2` |
| `src/pages/writing/sitemap.xml.ts`, `src/lib/` | `T-SITEMAP` |
| `content/blog/2026-11-09-fathomline-…` | `T-FATHOM-POST` |
| `content/blog/2026-10-28-mcp-browser-bridge-…` | `T-MCP-POST` |
| The other ten `content/blog/` posts listed on the node, `outside:live-blog-promotion` | `T-PROMOTE` |
| `outside:alexanderdbarclay-com-publish` | `G-PUBLISH` |
| `outside:social-announcement` | `T-ANNOUNCE` |

## Not in this graph

- **Plates II–V:** parked by the owner on 2026-09-08 until the upstream repos settle.
- **`PAGES_DEPLOY_TOKEN` rotation:** scheduled maintenance; the token expires by 2027-09-07 and fails as a 403.
- **The political essays:** held for the owner's voice pass and a source for every figure.
- **The rendered-page claims gate:** not scheduled; the link gate comes first.
- **Pruning `feat/shipped-projects`:** local housekeeping, no repo change.

## Done

- `T-STATUS`: #43 (`725e4db`) archived the 50 KB history and trimmed STATUS.md under 6 KB.
