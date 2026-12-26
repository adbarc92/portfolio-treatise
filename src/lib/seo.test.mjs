import { test } from "node:test";
import assert from "node:assert/strict";

import {
  aboutGraph,
  collectionGraph,
  eidosDocGraph,
  essayGraph,
  projectGraph,
  rootGraph,
  serializeJsonLd,
} from "./seo.mjs";

const CLAIMS = {
  meta: {
    thesis: "Easy to build and hard to trust.",
    byline: { name: "Alex Barclay", place: "Denver", role: "Senior Software Engineer, Garmin" },
    correspondence: { email: "example@example.com", github: "https://github.com/adbarc92", calendar: "" },
  },
  projects: [{ id: "halyard", name: "Halyard" }],
  catalogue: [
    {
      id: "fathomline",
      name: "Fathomline",
      blurb: "Eval harness.",
      source: "open",
      href: "https://github.com/adbarc92/fathomline",
      tags: ["python"],
      date: "2026-12-13",
    },
    {
      id: "own-ground",
      name: "Own Ground",
      blurb: "AI consulting.",
      source: "closed",
      href: "https://ownground.ai",
      tags: ["consulting"],
      date: "2026-12-01",
    },
  ],
};

test("serializeJsonLd neutralizes script breakout characters", () => {
  const out = serializeJsonLd({ text: "</script><script>alert(1)</script>&\u2028\u2029" });
  assert.ok(!out.includes("</script>"));
  assert.ok(out.includes("\\u003c/script\\u003e"));
  assert.deepEqual(JSON.parse(out), { text: "</script><script>alert(1)</script>&\u2028\u2029" });
});

test("rootGraph emits Person, WebSite, and WebPage ItemList from claims", () => {
  const graph = rootGraph(CLAIMS);
  assert.equal(graph["@context"], "https://schema.org");
  const types = graph["@graph"].map((n) => n["@type"]);
  assert.deepEqual(types, ["Person", "WebSite", "WebPage"]);
  const page = graph["@graph"][2];
  assert.equal(page.url, "https://alexanderdbarclay.com/");
  assert.equal(page.mainEntity.itemListElement.length, 3);
  assert.equal(page.mainEntity.itemListElement[0].url, "https://alexanderdbarclay.com/#halyard");
  assert.equal(
    page.mainEntity.itemListElement[1].url,
    "https://alexanderdbarclay.com/writing/projects/fathomline",
  );
});

test("projectGraph types open repos as SoftwareSourceCode and closed work as CreativeWork", () => {
  const open = projectGraph({ entry: CLAIMS.catalogue[0], claims: CLAIMS });
  assert.equal(open["@graph"][2]["@type"], "SoftwareSourceCode");
  assert.equal(open["@graph"][2].codeRepository, "https://github.com/adbarc92/fathomline");

  const closed = projectGraph({ entry: CLAIMS.catalogue[1], claims: CLAIMS });
  assert.equal(closed["@graph"][2]["@type"], "CreativeWork");
  assert.equal("codeRepository" in closed["@graph"][2], false);
});

test("essayGraph emits BlogPosting with canonical image and ISO date", () => {
  const post = {
    id: "on-the-name-eidos",
    data: {
      title: "On the Name Eidos",
      excerpt: "Plato and Aristotle.",
      date: new Date("2026-10-10"),
      category: "software",
      tags: ["philosophy", "ai"],
    },
  };
  const graph = essayGraph({ post, claims: CLAIMS });
  const article = graph["@graph"].find((n) => n["@type"] === "BlogPosting");
  assert.equal(article.url, "https://alexanderdbarclay.com/writing/on-the-name-eidos");
  assert.equal(
    article.image,
    "https://alexanderdbarclay.com/writing/images/og/on-the-name-eidos.png",
  );
  assert.equal(article.datePublished, "2026-10-10");
  assert.equal(article.keywords, "philosophy, ai");
});

test("eidosDocGraph, aboutGraph, and collectionGraph emit valid breadcrumbs", () => {
  const doc = eidosDocGraph({
    doc: { id: "architecture", data: { title: "Eidos Architecture", summary: "Spec.", version: "0.2" } },
    claims: CLAIMS,
  });
  assert.equal(doc["@graph"][2]["@type"], "TechArticle");
  assert.equal(doc["@graph"][3].itemListElement.at(-1).item, "https://alexanderdbarclay.com/writing/eidos/architecture");

  const about = aboutGraph(CLAIMS, "About Alex.");
  assert.equal(about["@graph"][2]["@type"], "ProfilePage");

  const col = collectionGraph({
    title: "Essays",
    path: "/writing/essays/",
    description: "Essays.",
    claims: CLAIMS,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Writing", path: "/writing/" },
      { name: "Essays", path: "/writing/essays/" },
    ],
  });
  assert.equal(col["@graph"][2].url, "https://alexanderdbarclay.com/writing/essays");
  assert.equal(col["@graph"][3].itemListElement[2].item, "https://alexanderdbarclay.com/writing/essays");
});
