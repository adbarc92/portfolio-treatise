# Project Status — `alexanderdbarclay.com` (`adbarc92/portfolio-treatise`)

> **Trimmed 2026-12-15.** The full file as of 2026-10-31 (50,749 bytes) is frozen verbatim in
> [Status-2026-12-15.md](Status-2026-12-15.md): the 10-08 summary, old next steps, known gaps,
> deploy notes, and every session log entry back to August. Read it for history; don't edit it.
> Keep this file under 6 KB: archive again rather than let it grow.

## State summary

_Last updated: 2026-12-15. Supersedes the 2026-10-31 summary (`main` at `3d0d2a6`, #37)._

**`main` is at `001979a` (#42).** Since #37: #39 drafted the context-curator post, #40 added
the docs graph, #41 added `AGENTS.md`, and #42 added Fathomline, Own Ground and Tenzy to the
catalogue and refreshed Hexy. Open PRs and the #42 deploy were not re-checked for this update.

**Catalogue, live in `claims.yaml`** (all `draft: false`): Fathomline, Own Ground, Tenzy, Hexy
(now Tauri 2, SvelteKit 5, PixiJS 8; desktop plus a browser demo) and Portfolio Site. Halyard,
reqdrive, Command-Center and mcp-browser-bridge are under `projects:`. The new claims are all
`verified: false` until their links are checked by hand. Still drafted in
`docs/drafts/catalogue-additions.yaml`: AppForge and Seven Deaths of the Meadow.

**Now: review every draft post, then promote it.** Alex's rule (2026-10-28): every shipped item
has a site entry and at least one post. Published: Eidos, On the Name Eidos, The Limits of a
Gate. Every other post in `content/blog/` is `draft: true`.

| Post | Before promoting |
|---|---|
| Tenzy, Hexy, Halyard, Command-Center, AppForge, Seven Deaths, reqdrive (10-28) | Alex's read; the open questions were answered on 10-28 |
| mcp-browser-bridge | mcp-browser-bridge#20 ships 1.2.3; then rewrite the origin-check and "no gated release yet" sentences |
| Fathomline (still dated 11-09) | Rewrite against what shipped; the catalogue entry is dated 2026-12-13 |
| Context Curator (11-23, #39) | Alex's read |
| The Price of the Ticket, The Ladder Problem, Poiesis | Older drafts. The two political essays need a voice pass and a source for every figure |

The Eidos/Poiesis review agenda is local-only: `docs/handoffs/d8e910cd-…md`.

**Next steps**

1. Review and promote the posts above.
2. Check each catalogue link by hand and flip `verified`. Publish AppForge and Seven Deaths.
3. Announce the site, which has never been announced, and post the Eidos essay (run it through
   LinkedIn's Post Inspector first).
4. `PAGES_DEPLOY_TOKEN` expires by 2027-09-07 at the latest, and fails at clone or push as a 403
   rather than at the "not set" guard.
5. Carried over (detail in the archive): no link gate; no README; only Halyard's plate drawn;
   Phase E (drop `/writing/blog` from `/writing/sitemap.xml`); the eidos pages and
   `/writing/about` not yet in the v2 vocabulary.

Deploys: a merge to `main` runs `build-gate-deploy`; `npm run deploy` is the fallback.

---

## Session log

_The three most recent entries. Older ones are in the archive._

### 2026-12-15 — STATUS.md archived and trimmed

- Copied the 50,749-byte file verbatim to `Status-2026-12-15.md`, then cut this one to the
  current state and reconciled it with `main` at `001979a` (#42). Docs only; the site is unchanged.

### 2026-10-31 — The 10-28 wrap merges (#37)

- #37 merged the 2026-10-28 State summary block and session-log entry. It changed only this
  file; nothing in the built site changed. CI deployed it cleanly.
- State delta: no open PRs. Next is still the essay review and promotion (State summary).

### 2026-10-28 — A post for every shipped item, held as drafts (#36)

- An agent audited shipped work against the site and drafted ten posts and four catalogue
  entries. A reviewer fixed about 15 factual errors (reqdrive's gate, mcp-browser-bridge's origin
  check, fathomline's spike results, tenzy details).
- Alex answered every open item in four multiple-choice rounds; the answers are in the posts.
  Editor's notes and `[CONFIRM]` markers were removed because the repo is public.
- Side effects shipped elsewhere: reqdrive#5 fixed its placeholder install URL (main's ShellCheck
  job will now flag SC2329 in the frozen `tests/simple-test.sh`, from a newer ShellCheck on the
  runners); seven-deaths-of-the-meadow#11 added the MIT licence.
- Next: the essay review and promotion (State summary).
