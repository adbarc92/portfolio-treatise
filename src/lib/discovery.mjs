// Builders for crawler/answer-engine discovery artifacts (robots.txt, llms.txt).
// Every line is derived from claims.yaml and published collections so drafts
// cannot leak and descriptions never drift from the pages themselves.
import { SITE, absoluteUrl } from "./site.mjs";

export function buildRobotsTxt() {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${absoluteUrl("/sitemap-index.xml")}`,
    `Sitemap: ${absoluteUrl("/writing/sitemap.xml")}`,
    "",
  ].join("\n");
}

const clean = (text) => String(text).replace(/\s+/g, " ").trim();

/**
 * @param {{ claims: object, posts: object[], eidos: object[] }} input
 */
export function buildLlmsTxt({ claims, posts, eidos }) {
  if (!claims?.meta?.thesis) throw new Error("llms.txt: claims.meta.thesis missing");
  if (!Array.isArray(claims.projects) || !Array.isArray(claims.catalogue)) {
    throw new Error("llms.txt: claims projects/catalogue missing");
  }

  const lines = [
    `# ${SITE.title}`,
    "",
    `> ${clean(claims.meta.thesis)}`,
    "",
    `Author: ${claims.meta.byline.name} (${claims.meta.byline.role}, ${claims.meta.byline.place}).`,
    "Note: Claim links in claims.yaml stay marked unverified until checked by hand.",
    "",
    "## Primary Pages",
    "",
    `- [Treatise](${absoluteUrl("/")}): Single-page overview of systems, shipped work, and essays.`,
    `- [Writing](${absoluteUrl("/writing/")}): Published essays, Eidos specification, and project entries.`,
    `- [About](${absoluteUrl("/writing/about")}): Background and contact links.`,
    `- [RSS Feed](${absoluteUrl(SITE.feed)}): Published essays feed (guids pinned to historical URLs).`,
    "",
    "## Control Planes and Verification Systems",
    "",
    ...claims.projects.map(
      (p) => `- [${p.name}](${absoluteUrl(`/#${p.id}`)}): ${clean(p.meta_line)}`,
    ),
    "",
    "## Shipped Catalogue",
    "",
    ...claims.catalogue.map(
      (c) =>
        `- [${c.name}](${absoluteUrl(`/writing/projects/${c.id}`)}): ${clean(c.blurb)} (${c.source} source)`,
    ),
  ];

  if (posts.length > 0) {
    lines.push("", "## Published Essays", "");
    for (const p of posts) {
      lines.push(`- [${p.data.title}](${absoluteUrl(`/writing/${p.id}`)}): ${clean(p.data.excerpt)}`);
    }
  }

  if (eidos.length > 0) {
    lines.push("", "## Eidos Specification", "");
    for (const d of eidos) {
      lines.push(`- [${d.data.title}](${absoluteUrl(`/writing/eidos/${d.id}`)}): ${clean(d.data.summary)}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}
