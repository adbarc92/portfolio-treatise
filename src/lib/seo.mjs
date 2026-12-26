// Structured data (JSON-LD) builders shared by the treatise and /writing/*.
// Every field comes from claims.yaml, site.mjs, or content frontmatter — no
// hardcoded metrics, reviews, or claims outside the single source of truth.
import { SITE, absoluteUrl, canonicalPath, essayCard } from "./site.mjs";

const PERSON_ID = `${SITE.origin}/#author`;
const WEBSITE_ID = `${SITE.origin}/#website`;

/** Serialize JSON-LD so no value can terminate the enclosing <script> tag. */
export function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function sameAsLinks(github) {
  const links = [];
  if (github) links.push(github);
  links.push("https://www.linkedin.com/in/alex-barclay/");
  return [...new Set(links)];
}

/** @param {{ name: string, place: string, role: string }} byline */
export function personNode(byline, correspondence) {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: byline.name,
    url: `${SITE.origin}/`,
    jobTitle: byline.role,
    address: {
      "@type": "PostalAddress",
      addressLocality: byline.place,
    },
    sameAs: sameAsLinks(correspondence?.github),
  };
}

export function websiteNode(description) {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: `${SITE.origin}/`,
    name: SITE.title,
    description,
    inLanguage: "en-US",
    author: { "@id": PERSON_ID },
  };
}

/**
 * @param {{ name: string, path: string }[]} items
 */
export function breadcrumbList(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(canonicalPath(item.path)),
    })),
  };
}

/**
 * Open-source catalogue entries map to SoftwareSourceCode; closed entries
 * include commercial apps and a consulting practice, so CreativeWork avoids
 * mislabelling a non-software service as SoftwareApplication.
 */
function catalogueWorkNode(entry) {
  const url = absoluteUrl(`/writing/projects/${entry.id}`);
  const common = {
    name: entry.name,
    description: entry.blurb,
    url,
    author: { "@id": PERSON_ID },
    dateCreated: new Date(String(entry.date)).toISOString().slice(0, 10),
    keywords: entry.tags.join(", "),
  };
  if (entry.source === "open") {
    return {
      "@type": "SoftwareSourceCode",
      ...common,
      codeRepository: entry.href,
    };
  }
  return {
    "@type": "CreativeWork",
    ...common,
    sameAs: [entry.href],
  };
}

export function rootGraph(claims) {
  const itemList = [
    ...claims.projects.map((p) => ({
      name: p.name,
      url: absoluteUrl(`/#${p.id}`),
    })),
    ...claims.catalogue.map((c) => ({
      name: c.name,
      url: absoluteUrl(`/writing/projects/${c.id}`),
    })),
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(claims.meta.thesis),
      {
        "@type": "WebPage",
        "@id": `${SITE.origin}/#webpage`,
        url: `${SITE.origin}/`,
        name: `${SITE.title} — A Treatise on Trustworthy Autonomous Systems`,
        description: claims.meta.thesis,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": PERSON_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: itemList.map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: item.name,
            url: item.url,
          })),
        },
      },
    ],
  };
}

export function aboutGraph(claims, description) {
  const url = absoluteUrl("/writing/about");
  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(SITE.description),
      {
        "@type": "ProfilePage",
        url,
        name: `About — ${SITE.title}`,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: { "@id": PERSON_ID },
      },
      breadcrumbList([
        { name: "Home", path: "/" },
        { name: "Writing", path: "/writing/" },
        { name: "About", path: "/writing/about" },
      ]),
    ],
  };
}

export function collectionGraph({ title, path, description, claims, breadcrumbs }) {
  const url = absoluteUrl(canonicalPath(path));
  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(SITE.description),
      {
        "@type": "CollectionPage",
        url,
        name: title ? `${title} — ${SITE.title}` : SITE.title,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        author: { "@id": PERSON_ID },
      },
      breadcrumbList(breadcrumbs),
    ],
  };
}

export function essayGraph({ post, claims }) {
  const url = absoluteUrl(`/writing/${post.id}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(SITE.description),
      {
        "@type": "BlogPosting",
        headline: post.data.title,
        description: post.data.excerpt,
        url,
        mainEntityOfPage: url,
        image: absoluteUrl(essayCard(post.id)),
        datePublished: post.data.date.toISOString().slice(0, 10),
        articleSection: post.data.category,
        keywords: post.data.tags.join(", "),
        inLanguage: "en-US",
        author: { "@id": PERSON_ID },
        publisher: { "@id": PERSON_ID },
        isPartOf: { "@id": WEBSITE_ID },
      },
      breadcrumbList([
        { name: "Home", path: "/" },
        { name: "Writing", path: "/writing/" },
        { name: post.data.title, path: `/writing/${post.id}` },
      ]),
    ],
  };
}

export function projectGraph({ entry, claims }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(SITE.description),
      catalogueWorkNode(entry),
      breadcrumbList([
        { name: "Home", path: "/" },
        { name: "Writing", path: "/writing/" },
        { name: "Projects", path: "/writing/projects" },
        { name: entry.name, path: `/writing/projects/${entry.id}` },
      ]),
    ],
  };
}

export function eidosDocGraph({ doc, claims }) {
  const url = absoluteUrl(`/writing/eidos/${doc.id}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      personNode(claims.meta.byline, claims.meta.correspondence),
      websiteNode(SITE.description),
      {
        "@type": "TechArticle",
        headline: doc.data.title,
        description: doc.data.summary,
        version: doc.data.version,
        url,
        mainEntityOfPage: url,
        inLanguage: "en-US",
        author: { "@id": PERSON_ID },
        isPartOf: {
          "@type": "CreativeWorkSeries",
          name: "Eidos Specification",
          url: absoluteUrl("/writing/eidos"),
        },
      },
      breadcrumbList([
        { name: "Home", path: "/" },
        { name: "Writing", path: "/writing/" },
        { name: "Eidos", path: "/writing/eidos" },
        { name: doc.data.title, path: `/writing/eidos/${doc.id}` },
      ]),
    ],
  };
}
