# Voice Profile

Empirical style guide for prose on `alexanderdbarclay.com`. The chat metrics come from 724 messages Alex wrote himself between December 6 and December 18, 2026 (22,442 words, 1,825 sentences across 180 conversations), combined with the existing plain-voice rules used for external writing.

This profile contains no private conversation excerpts, personal file paths, secrets, or conversation identifiers. Pasted briefs, templates, markdown docs, bullet lists, code blocks, URLs, emails, and file paths were stripped before counting. Out of 826 raw user-input turns, 102 were excluded by those filters (37 too short, 23 long likely pastes, 17 template markers, 16 structured lists, 3 code pastes, 3 markdown docs, 2 low alpha ratio, 1 bare slash command).

## Summary

Alex writes short, direct, plain-verb sentences. He almost never uses em dashes, en dashes, semicolons, antithesis clichés, or formal academic filler. He uses contractions naturally and picks concrete everyday verbs over abstract ones.

The earlier copy on `/writing/about` and in `claims.yaml` drifted far from that register.

| Metric | All messages (n=724) | Longer, 20+ words (n=376) | Before: `content/about.md` | Before: `claims.yaml` | Target for site prose |
|---|---:|---:|---:|---:|---|
| Median sentence length (words) | 10.0 | 12.0 | 26.0 | 23.5 | 10 to 15 |
| Mean sentence length (words) | 12.3 | 14.1 | 23.4 | 25.2 | 11 to 16 |
| p90 sentence length (words) | 23.0 | 26.0 | 33.3 | 44.0 | <= 25 |
| Em dashes per 1,000 words | 0.27 | 0.32 | 0.00 | 16.68 | 0 |
| En dashes per 1,000 words | 0.09 | 0.11 | 0.00 | 2.38 | 0 |
| Spaced hyphens (` - `, ` -- `) | 0.00 | 0.00 | 0.00 | 0.00 | 0 |
| Semicolons per 1,000 words | 0.40 | 0.47 | 0.00 | 3.18 | 0 |
| Colons per 1,000 words | 3.97 | 4.21 | 5.35 | 12.71 | <= 4 (lists/examples only) |
| Contraction share | 77.9% | 75.2% | 0.0% | 0.0% | Natural (use where spoken) |
| Everyday : Latinate verb ratio | 33.4 : 1 | 31.9 : 1 | 2.0 : 1 | 56 : 0 | Plain verbs first |

`claims.yaml` had **62x** more em dashes per 1,000 words than the chat corpus (21 in 1,259 words vs 6 in 22,442 words). It also had **8x** more semicolons and **3x** more colons.

In the 20+ word turns, sentence lengths stay tight.

| Sentence length bucket | Share of sentences |
|---|---:|
| 1 to 10 words | 42.5% |
| 11 to 20 words | 38.5% |
| 21 to 35 words | 15.1% |
| Over 35 words | 3.9% |

## Rhythm and punctuation

- **One idea per sentence.** Aim for 10 to 16 words on average. Break sentences over 25 words.
- **Periods and commas do the work.** In the corpus, periods occur at 56.1 per 1,000 words and commas at 44.8.
- **Zero em dashes, en dashes, and spaced hyphens in body prose.** Use a period or a comma instead. Don't swap them for parentheses to keep the same clause. Two exceptions apply. `<title>` tags keep the existing `pageTitle()` separator pinned by `src/lib/site.test.mjs`, and hyphenated names like `Clopper-Pearson` use an ASCII hyphen.
- **Zero semicolons in body prose.** Split the sentence. Quoted negative examples below are exempt.
- **Colons only before a list or example.** Don't use a mid-sentence colon as a connector.
- **Straight quotes and apostrophes.** Curly double quotes appeared 0 times in the corpus.
- **Natural contractions.** Contractions made up 77.9% of contractible pairs (519 vs 147), and 75.2% in longer turns. Use `don't`, `doesn't`, `it's`, `can't`, `isn't`, `didn't`, `that's`, and `won't` instead of stiff uncontracted forms.

## Diction, transitions, and directness

- **Everyday verbs over Latinate ones.** Common verbs include `run`, `build`, `make`, `show`, `use`, `fail`, `check`, `fix`, `keep`, `stop`, `catch`, `ship`, `read`, `write`, `work`, and `break`.
- **Simple connectors.** Most frequent per 1,000 words: `and` (28.5), `then` (7.8), `so` (3.8), `if` (3.7), `also` (3.4), `but` (3.3), `or` (2.9), `just` (2.7), `when` (1.0), `while` (0.85), `still` (0.76), `because` (0.67), and `instead` (0.31).
- **Directness over hedging.** Action and direct wording outweighed hedges 8.3 to 1 (54.1 vs 6.55 per 1,000 words). In longer turns, the ratio was 7.8 to 1. When uncertainty is real, use plain hedges (`could`, `seems`, `probably`, `might`) and avoid stacked qualifiers.
- **Active voice and concrete nouns.** Name the mechanism, tool, limit, or number. Say what a system does and what it doesn't do yet.

## Words and constructions to cut

### Zero occurrences in the 22,442-word corpus

52 of 63 tracked AI-style words never appeared:

`delve`, `tapestry`, `pivotal`, `crucial`, `underscore`, `underscores`, `showcase`, `showcases`, `foster`, `enhance`, `testament`, `vibrant`, `utilize`, `seamless`, `seamlessly`, `cutting-edge`, `game-changer`, `blazingly`, `passionate`, `delightful`, `crafting`, `boasts`, `symphony`, `holistic`, `multifaceted`, `nuanced`, `realm`, `beacon`, `embark`, `ever-evolving`, `groundbreaking`, `transformative`, `synergy`, `ecosystem`, `intricate`, `meticulous`, `meticulously`, `elevate`, `unlock`, `unleash`, `paramount`, `indispensable`, `bespoke`, `resonates`, `resonate`, `curated`, `thoughtful`, `conviction`, `notably`, `quietly`, `effortlessly`, `elegantly`.

Zero-occurrence academic transitions and clichés:

`moreover`, `furthermore`, `additionally`, `therefore`, `thus`, `hence`, `meanwhile`, `nonetheless`, `nevertheless`, `consequently`, `in fact`, `in other words`, `which is to say`, `that said`, `that being said`, `it is important to note`, `at the end of the day`, `the reality is`, `more than just`, `worth noting`, `the thing is`, `by design`, `by construction`, `was never X; it was Y`, `stands as`, `not only X, but Y`, `i'd love to`, `excited to`, `thrilled to`, `reach out`, `quick chat`, `let me know if`, `hope this helps`.

Zero-occurrence abstract metaphor nouns:

`substrate`, `wedge`, `vector`, `primitive`, `paradigm`, `ratchet`, `north star`, `flywheel`, `blueprint`, `bedrock`, `cornerstone`, `linchpin`, `backbone`, `arena`, `theater`, `craft`, `artistry`.

### Near-zero or genre-excluded terms

- **Antithesis clichés.** `not X, but Y` appeared only 2 times (0.89 per 10,000 words) and `not just X, but Y` once (0.45 per 10,000 words). State the point directly instead.
- **Rare formal connectors.** `rather than` (8), `in order to` (6), `from X to Y` on non-scales (5), and `serves as` (4) stay rare in speech and belong out of public site copy.
- **Caveats from raw counts.** `leverage` appeared 27 times across 26 planning turns, likely primed by prompt wording. Public copy still replaces it with `use`. `harness` appeared 6 times, mostly in literal technical references. Keep it only for literal test or evaluation tooling. `pillar` (9), `surface` (4), and `scaffolding` (1) appeared occasionally in planning talk. Avoid them as decorative metaphors in public prose.

## Genre calibration

The corpus comes from task-directed chat, so three chat habits don't carry over to published prose.

- **Terminal periods.** 68.9% of chat turns drop the final period. Published prose ends every sentence with a period or question mark.
- **Chat openers and imperatives.** Turns often open with `let's`, `okay`, `yes`, or bare imperatives (`run`, `fix`, `check`). Prefer declarative sentences, using direct questions when they help.
- **First-person plural.** Chat uses `we` heavily (14.0 per 1,000 words) when addressing an assistant. Portfolio copy uses `I` for solo work and names the project or practice otherwise.

## Tension with `DESIGN-SYSTEM.md`

`DESIGN-SYSTEM.md` section 5 asks for periodic sentences, concession-before-claim framing, and understatement. That guidance pushed earlier drafts toward 25 to 45 word sentences loaded with em dashes and subordinate clauses. Section 5 should be updated to point here once Alex confirms this profile.

## Quick check before publishing copy

1. Are most sentences 10 to 20 words, with p90 at or below 25?
2. Are there zero em dashes, zero en dashes, zero spaced hyphens, and zero semicolons in body prose?
3. Are contractions used naturally where a person would speak them?
4. Did any banned word, `which is to say`, `by construction`, `conviction`, or `not just X, but Y` slip in?
5. Does every factual claim still match `claims.yaml`, with its citation marker and `not_yet` caveat intact?
