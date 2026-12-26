import { test } from "node:test";
import assert from "node:assert/strict";

import { buildLlmsTxt, buildRobotsTxt } from "./discovery.mjs";

test("buildRobotsTxt allows crawling and advertises both sitemaps", () => {
  const txt = buildRobotsTxt();
  assert.match(txt, /^User-agent: \*/m);
  assert.match(txt, /^Allow: \//m);
  assert.match(txt, /^Sitemap: https:\/\/alexanderdbarclay\.com\/sitemap-index\.xml$/m);
  assert.match(txt, /^Sitemap: https:\/\/alexanderdbarclay\.com\/writing\/sitemap\.xml$/m);
});

test("buildLlmsTxt emits grounded entries and fails closed without thesis", () => {
  assert.throws(() => buildLlmsTxt({ claims: {}, posts: [], eidos: [] }), /thesis missing/);

  const txt = buildLlmsTxt({
    claims: {
      meta: {
        thesis: "Easy to build.\nHard to trust.",
        byline: { name: "Alex Barclay", role: "Senior Software Engineer, Garmin", place: "Denver" },
      },
      projects: [{ id: "halyard", name: "Halyard", meta_line: "RELEASE PIPELINE" }],
      catalogue: [
        { id: "hexy", name: "Hexy", blurb: "Hex map maker.", source: "closed" },
      ],
    },
    posts: [
      { id: "the-limits-of-a-gate", data: { title: "The Limits of a Gate", excerpt: "Where gates stop." } },
    ],
    eidos: [
      { id: "architecture", data: { title: "Eidos Architecture", summary: "The spec." } },
    ],
  });

  assert.match(txt, /> Easy to build\. Hard to trust\./);
  assert.match(txt, /https:\/\/alexanderdbarclay\.com\/#halyard/);
  assert.match(txt, /https:\/\/alexanderdbarclay\.com\/writing\/projects\/hexy/);
  assert.match(txt, /https:\/\/alexanderdbarclay\.com\/writing\/the-limits-of-a-gate/);
  assert.match(txt, /https:\/\/alexanderdbarclay\.com\/writing\/eidos\/architecture/);
  assert.match(txt, /unverified until checked by hand/);
});
