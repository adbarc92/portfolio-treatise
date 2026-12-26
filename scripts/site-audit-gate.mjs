// Deterministic offline audit gate over BUILT OUTPUT (dist/).
// Zero external dependencies (runs under plain Node 22). Fail-closed:
// missing dist/, empty HTML scan, or any violation exits 1.
//
// Checks:
//   1. Internal link & #fragment resolution + target="_blank" rel hardening
//   2. SEO & social meta parity (lang, unique title/description, canonical,
//      favicon, OpenGraph w/h/alt, Twitter card, RSS link)
//   3. JSON-LD validity (JSON.parse, @context, @graph/@type, no </script breakout,
//      internal URLs resolve)
//   4. Static WCAG 2.2 AA accessibility (single h1, no skipped heading levels,
//      skip link, main landmark, nav aria-label, svg/img labels, token contrast)
//   5. Zero-client-JS invariant on /writing/* (only application/ld+json allowed)
//   6. Discovery artifacts (robots.txt, llms.txt, favicon.svg, sitemaps, RSS
//      with pinned /writing/blog/<slug> isPermaLink="false" guids)
//   7. Draft leak, OPSEC/path leak, .map/.env, and PNG metadata chunk hygiene
//   8. External HTTPS-only anchor hygiene (never flips claims.yaml verified)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { SITE, canonicalPath, essayCard } from "../src/lib/site.mjs";
import { stripDate } from "../src/lib/slugs.mjs";

const ORIGIN = SITE.origin;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const decodeEntities = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

const stripNoise = (html) =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "");

function parseAttrs(tag) {
  const attrs = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

function parseMetaMap(head) {
  const map = new Map();
  for (const m of head.matchAll(/<meta\b([^>]*)>/gi)) {
    const a = parseAttrs(m[1]);
    const key = (a.property || a.name || "").toLowerCase();
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(a.content ?? "");
  }
  return map;
}

function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]) {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** WCAG contrast ratio between two #RRGGBB hex colors. */
export function contrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) throw new Error(`invalid hex color: ${hexA} / ${hexB}`);
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Return the list of metadata chunk types present in a PNG buffer. */
export function findPngMetadataChunks(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) return ["NOT_PNG"];
  const flagged = new Set(["eXIf", "caBX", "iTXt"]);
  const found = [];
  let off = 8;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString("latin1");
    if (flagged.has(type)) found.push(type);
    if (type === "IEND") break;
    off += 12 + len;
  }
  return found;
}

/** Draft essay slugs parsed without external YAML deps. */
export function readDraftSlugs(blogDir) {
  if (!existsSync(blogDir)) return [];
  const drafts = [];
  for (const name of readdirSync(blogDir)) {
    if (!name.endsWith(".md")) continue;
    const text = readFileSync(path.join(blogDir, name), "utf8");
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    if (fm && /^draft:\s*true\s*$/m.test(fm[1])) {
      drafts.push(stripDate(name));
    }
  }
  return drafts;
}

/** Normalized same-site URL paths named in a text/XML document; prose is ignored. */
function collectSitePaths(doc) {
  const paths = new Set();
  const siteHost = new URL(ORIGIN).host;
  // Absolute URLs, plus root-relative tokens such as "](/writing/slug)".
  for (const [token] of decodeEntities(doc).matchAll(/(?:https?:\/\/|(?<![\w/.:<-])\/)[^\s<>()[\]"'`]+/gi)) {
    let url;
    try {
      url = new URL(token, ORIGIN);
    } catch {
      continue;
    }
    if (url.host !== siteHost) continue;
    let pathname = url.pathname;
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      // Malformed escape: compare the raw path.
    }
    paths.add(
      pathname
        .replace(/[.,;:!?*]+$/, "")
        .replace(/(?:\/index)?\.html$/, "")
        .replace(/\/+$/, ""),
    );
  }
  return paths;
}

function countUnverifiedClaims(claimsFile) {
  if (!existsSync(claimsFile)) return null;
  const text = readFileSync(claimsFile, "utf8");
  return (text.match(/^\s*verified:\s*false\b/gm) ?? []).length;
}

function resolveDistFile(distDir, urlPath) {
  const clean = urlPath.split(/[?#]/)[0];
  const rel = decodeURIComponent(clean).replace(/^\/+/, "");
  if (!rel) return path.join(distDir, "index.html");
  const candidates = [
    path.join(distDir, rel),
    path.join(distDir, rel, "index.html"),
    path.join(distDir, `${rel}.html`),
  ];
  return candidates.find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

function routePathFromFile(distDir, file) {
  const rel = path.relative(distDir, file).split(path.sep).join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return `/${rel}`;
}

function collectIds(html) {
  const ids = new Set();
  for (const m of stripNoise(html).matchAll(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    ids.add(decodeEntities(m[1] ?? m[2]));
  }
  return ids;
}

function collectJsonLdUrls(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdUrls(item, out);
    return out;
  }
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === "string" && v.startsWith(`${ORIGIN}/`) && (k === "url" || k === "item" || k === "image" || k === "mainEntityOfPage")) {
      out.push(v);
    } else if (typeof v === "object") {
      collectJsonLdUrls(v, out);
    }
  }
  return out;
}

function checkContrast(distDir, cssText, errors) {
  const tokens = {};
  for (const m of cssText.matchAll(/(--[\w-]+)\s*:\s*([^;}\n]+)/g)) {
    tokens[m[1]] = m[2].trim();
  }
  const resolveToken = (v, depth = 0) => {
    if (!v || depth > 5) return v;
    const m = /^var\((--[\w-]+)\)$/.exec(v);
    return m ? resolveToken(tokens[m[1]], depth + 1) : v;
  };
  const ground = resolveToken(tokens["--ink-ground"]);
  const bone = resolveToken(tokens["--bone"]);
  const muted = resolveToken(tokens["--bone-muted"]);
  if (!hexToRgb(ground ?? "") || !hexToRgb(bone ?? "") || !hexToRgb(muted ?? "")) {
    errors.push(`contrast: missing core color tokens in ${distDir} CSS`);
    return;
  }
  const boneRatio = contrastRatio(bone, ground);
  if (boneRatio < 10) errors.push(`contrast: --bone (${bone}) on --ink-ground (${ground}) is ${boneRatio.toFixed(2)}:1 (< 10:1)`);
  const mutedRatio = contrastRatio(muted, ground);
  if (mutedRatio < 4.5) errors.push(`contrast: --bone-muted (${muted}) on --ink-ground (${ground}) is ${mutedRatio.toFixed(2)}:1 (< 4.5:1)`);

  const faintMatch = /\.margin-note\s+\.faint\s*\{[^}]*color\s*:\s*([^;}\s]+)/.exec(cssText);
  if (faintMatch) {
    const faintVal = resolveToken(faintMatch[1]);
    if (!hexToRgb(faintVal ?? "")) {
      errors.push(`contrast: .margin-note .faint uses non-opaque/unresolved color "${faintMatch[1]}"`);
    } else {
      const r = contrastRatio(faintVal, ground);
      if (r < 4.5) errors.push(`contrast: .margin-note .faint (${faintVal}) is ${r.toFixed(2)}:1 (< 4.5:1)`);
    }
  }
}

export function auditDist(distDir, { blogDir, claimsFile } = {}) {
  const errors = [];
  let files;
  try {
    files = walk(distDir);
  } catch (e) {
    return { errors: [`audit gate: cannot read ${distDir}: ${e.message}`], stats: { pages: 0, unverifiedClaims: null } };
  }

  const htmlFiles = files.filter((f) => f.endsWith(".html"));
  if (htmlFiles.length === 0) {
    return { errors: [`audit gate: no HTML files in ${distDir} — failing closed`], stats: { pages: 0, unverifiedClaims: null } };
  }

  // 1. Forbidden files (.map, .env) and PNG metadata chunks
  for (const f of files) {
    const rel = path.relative(distDir, f).split(path.sep).join("/");
    const base = path.basename(f);
    if (f.endsWith(".map")) errors.push(`opsec: source map emitted: ${rel}`);
    if (base === ".env" || base.startsWith(".env.")) errors.push(`opsec: env file emitted: ${rel}`);
    if (f.endsWith(".png")) {
      const chunks = findPngMetadataChunks(readFileSync(f));
      if (chunks.length > 0) errors.push(`metadata: ${rel} contains disallowed PNG chunk(s): ${chunks.join(", ")}`);
    }
  }

  // 2. CSS contrast checks
  const cssText = files.filter((f) => f.endsWith(".css")).map((f) => readFileSync(f, "utf8")).join("\n");
  checkContrast(distDir, cssText, errors);

  // 3. Discovery artifacts
  const required = ["robots.txt", "llms.txt", "favicon.svg", "sitemap-index.xml", "writing/sitemap.xml", "writing/rss.xml"];
  for (const rel of required) {
    const full = path.join(distDir, ...rel.split("/"));
    if (!existsSync(full) || statSync(full).size === 0) {
      errors.push(`discovery: missing or empty ${rel}`);
    }
  }

  const robotsPath = path.join(distDir, "robots.txt");
  if (existsSync(robotsPath)) {
    const robots = readFileSync(robotsPath, "utf8");
    if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap-index.xml`)) errors.push("discovery: robots.txt missing sitemap-index.xml");
    if (!robots.includes(`Sitemap: ${ORIGIN}/writing/sitemap.xml`)) errors.push("discovery: robots.txt missing writing/sitemap.xml");
  }

  const idsByFile = new Map();
  for (const f of htmlFiles) idsByFile.set(f, collectIds(readFileSync(f, "utf8")));

  const llmsPath = path.join(distDir, "llms.txt");
  if (existsSync(llmsPath)) {
    const llms = readFileSync(llmsPath, "utf8");
    for (const m of llms.matchAll(new RegExp(`${ORIGIN.replace(/\./g, "\\.")}([^\\s)]+)`, "g"))) {
      const urlPath = m[1];
      const [pathname, hash] = urlPath.split("#");
      const target = resolveDistFile(distDir, pathname);
      if (!target) errors.push(`discovery: llms.txt references missing path ${urlPath}`);
      else if (hash && target.endsWith(".html") && !idsByFile.get(target)?.has(hash)) {
        errors.push(`discovery: llms.txt references missing fragment ${urlPath}`);
      }
    }
  }

  // RSS pinned guid check
  const rssPath = path.join(distDir, "writing", "rss.xml");
  if (existsSync(rssPath)) {
    const rss = readFileSync(rssPath, "utf8");
    const items = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    if (items.length === 0) errors.push("rss: writing/rss.xml has zero items");
    for (const [, block] of items) {
      const link = /<link>([^<]+)<\/link>/.exec(block)?.[1];
      const guidMatch = /<guid\s+isPermaLink="false">([^<]+)<\/guid>/.exec(block);
      if (!link || !guidMatch) {
        errors.push("rss: item missing <link> or <guid isPermaLink=\"false\">");
        continue;
      }
      const slug = link.replace(`${ORIGIN}/writing/`, "");
      const expectedGuid = `${ORIGIN}/writing/blog/${slug}`;
      if (guidMatch[1] !== expectedGuid) {
        errors.push(`rss: guid drift for ${slug}: got ${guidMatch[1]}, expected ${expectedGuid}`);
      }
    }
  }

  // 4. Draft slug leaks across emitted output
  const draftSlugs = readDraftSlugs(blogDir);
  if (draftSlugs.length > 0) {
    const leakTargets = ["llms.txt", "writing/rss.xml", "writing/sitemap.xml", "sitemap-0.xml"]
      .map((rel) => ({ rel, full: path.join(distDir, ...rel.split("/")) }))
      .filter(({ full }) => existsSync(full))
      .map(({ rel, full }) => ({ rel, paths: collectSitePaths(readFileSync(full, "utf8")) }));
    for (const slug of draftSlugs) {
      if (existsSync(path.join(distDir, "writing", slug, "index.html"))) {
        errors.push(`draft leak: built page dist/writing/${slug}/index.html`);
      }
      // Whole paths, not substrings: a slug like "trust" is also an ordinary word.
      const draftPaths = [`/writing/${slug}`, `/writing/blog/${slug}`, essayCard(slug)];
      for (const { rel, paths } of leakTargets) {
        if (draftPaths.some((p) => paths.has(p))) {
          errors.push(`draft leak: slug "${slug}" found in ${rel}`);
        }
      }
    }
  }

  // 5. Per-page SEO, JSON-LD, links, a11y, zero-JS, and OPSEC path checks
  const seenTitles = new Map();
  const seenDescs = new Map();
  let pageCount = 0;

  for (const file of htmlFiles) {
    const rel = path.relative(distDir, file).split(path.sep).join("/");
    const route = routePathFromFile(distDir, file);
    const html = readFileSync(file, "utf8");

    // Local filesystem path leaks
    if (/(?:[A-Z]:\\Users\\|E:\\MajorProjects|\/Users\/[a-z])/i.test(html)) {
      errors.push(`opsec: local filesystem path leaked in ${rel}`);
    }

    const isRedirect = /<meta[^>]+http-equiv=["']?refresh["']?/i.test(html);
    if (isRedirect) {
      const refresh = /content=["']\d+;\s*url=([^"']+)["']/i.exec(html)?.[1];
      if (refresh && refresh.startsWith("/")) {
        if (!resolveDistFile(distDir, refresh)) errors.push(`redirect: ${rel} points to missing ${refresh}`);
      }
      continue;
    }

    pageCount++;
    if (!/<html\b[^>]*\blang=["']en["']/i.test(html)) errors.push(`seo: ${rel} missing <html lang="en">`);

    const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? "";
    const meta = parseMetaMap(head);
    const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1]?.trim() ?? "");
    const desc = meta.get("description")?.[0]?.trim() ?? "";

    if (!title) errors.push(`seo: ${rel} missing <title>`);
    else if (seenTitles.has(title)) errors.push(`seo: duplicate <title> "${title}" in ${rel} and ${seenTitles.get(title)}`);
    else seenTitles.set(title, rel);

    if (!desc) errors.push(`seo: ${rel} missing meta description`);
    else if (seenDescs.has(desc)) errors.push(`seo: duplicate meta description in ${rel} and ${seenDescs.get(desc)}`);
    else seenDescs.set(desc, rel);

    const expectedCanonical = `${ORIGIN}${canonicalPath(route)}`;
    const canonicalTag = [...head.matchAll(/<link\b([^>]*)>/gi)]
      .map((m) => parseAttrs(m[1]))
      .find((a) => a.rel === "canonical");
    if (canonicalTag?.href !== expectedCanonical) {
      errors.push(`seo: ${rel} canonical "${canonicalTag?.href ?? ""}" != "${expectedCanonical}"`);
    }

    const iconTag = [...head.matchAll(/<link\b([^>]*)>/gi)]
      .map((m) => parseAttrs(m[1]))
      .find((a) => a.rel === "icon");
    if (!iconTag?.href || !resolveDistFile(distDir, iconTag.href)) {
      errors.push(`seo: ${rel} missing or broken favicon link`);
    }

    const rssTag = [...head.matchAll(/<link\b([^>]*)>/gi)]
      .map((m) => parseAttrs(m[1]))
      .find((a) => a.rel === "alternate" && a.type === "application/rss+xml");
    if (rssTag?.href !== `${ORIGIN}${SITE.feed}`) errors.push(`seo: ${rel} missing RSS alternate link`);

    for (const key of ["og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt", "og:locale", "twitter:card", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"]) {
      if (!meta.get(key)?.[0]?.trim()) errors.push(`seo: ${rel} missing ${key}`);
    }
    const ogImg = meta.get("og:image")?.[0] ?? "";
    if (ogImg.startsWith(`${ORIGIN}/`) && !resolveDistFile(distDir, ogImg.slice(ORIGIN.length))) {
      errors.push(`seo: ${rel} og:image missing in dist/: ${ogImg}`);
    }

    // Scripts: JSON-LD validation + zero-JS on /writing/*
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    let jsonLdCount = 0;
    let execScriptCount = 0;
    for (const [, rawAttrs, body] of scripts) {
      const attrs = parseAttrs(rawAttrs);
      if ((attrs.type ?? "").toLowerCase() === "application/ld+json") {
        jsonLdCount++;
        if (attrs.src) errors.push(`json-ld: ${rel} json-ld script must be inline`);
        let parsed;
        try {
          parsed = JSON.parse(body);
        } catch (e) {
          errors.push(`json-ld: ${rel} invalid JSON (${e.message})`);
          continue;
        }
        if (parsed["@context"] !== "https://schema.org") errors.push(`json-ld: ${rel} bad @context`);
        const nodes = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [parsed];
        if (nodes.length === 0 || nodes.some((n) => !n?.["@type"])) errors.push(`json-ld: ${rel} node missing @type`);
        for (const u of collectJsonLdUrls(parsed)) {
          const [pathname, hash] = u.slice(ORIGIN.length).split("#");
          const target = resolveDistFile(distDir, pathname);
          if (!target) errors.push(`json-ld: ${rel} URL does not resolve in dist/: ${u}`);
          else if (hash && target.endsWith(".html") && !idsByFile.get(target)?.has(hash)) {
            errors.push(`json-ld: ${rel} fragment does not resolve in dist/: ${u}`);
          }
        }
      } else {
        execScriptCount++;
        if (attrs.src) errors.push(`js: ${rel} unexpected external script ${attrs.src}`);
      }
    }
    if (jsonLdCount === 0) errors.push(`json-ld: ${rel} missing structured data`);
    if (rel.startsWith("writing/") && execScriptCount > 0) {
      errors.push(`zero-js: ${rel} ships ${execScriptCount} executable <script> tag(s)`);
    }
    if (rel === "index.html" && execScriptCount > 1) {
      errors.push(`js: ${rel} ships ${execScriptCount} executable scripts (max 1 plate observer)`);
    }

    // Accessibility checks on stripped markup
    const clean = stripNoise(html);
    if (!/<main\b[^>]*\bid=["']main-content["']/i.test(clean)) errors.push(`a11y: ${rel} missing <main id="main-content">`);
    if (!/<a\b[^>]*class=["'][^"']*skip-link[^"']*["'][^>]*href=["']#main-content["']/i.test(clean)) {
      errors.push(`a11y: ${rel} missing skip-link to #main-content`);
    }

    const headings = [...clean.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
    const h1Count = headings.filter((n) => n === 1).length;
    if (h1Count !== 1) errors.push(`a11y: ${rel} expected 1 <h1>, got ${h1Count}`);
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] > headings[i - 1] + 1) {
        errors.push(`a11y: ${rel} skipped heading level h${headings[i - 1]} -> h${headings[i]}`);
      }
    }

    for (const m of clean.matchAll(/<nav\b([^>]*)>/gi)) {
      const attrs = parseAttrs(m[1]);
      if (!attrs["aria-label"]?.trim() && !attrs["aria-labelledby"]?.trim()) {
        errors.push(`a11y: ${rel} <nav> missing aria-label`);
      }
    }

    for (const m of clean.matchAll(/<img\b([^>]*)>/gi)) {
      const attrs = parseAttrs(m[1]);
      if (!("alt" in attrs)) errors.push(`a11y: ${rel} <img> missing alt attribute`);
    }

    for (const m of clean.matchAll(/<svg\b([^>]*)>/gi)) {
      const attrs = parseAttrs(m[1]);
      const hidden = attrs["aria-hidden"] === "true";
      const labeled = attrs.role === "img" && Boolean(attrs["aria-label"]?.trim());
      if (!hidden && !labeled) errors.push(`a11y: ${rel} <svg> must be aria-hidden="true" or role="img" with aria-label`);
    }

    // Internal links, fragments, HTTPS-only external links, target="_blank" rel safety
    for (const m of clean.matchAll(/<a\b([^>]*)>/gi)) {
      const attrs = parseAttrs(m[1]);
      const href = attrs.href ?? "";
      if (!href) continue;

      if (attrs.target === "_blank") {
        const relTokens = new Set((attrs.rel ?? "").toLowerCase().split(/\s+/));
        if (!relTokens.has("noopener") || !relTokens.has("noreferrer")) {
          errors.push(`security: ${rel} target="_blank" missing rel="noopener noreferrer" on ${href}`);
        }
      }

      if (/^(mailto:|tel:|data:|javascript:)/i.test(href)) continue;
      if (/^http:\/\//i.test(href)) {
        errors.push(`security: ${rel} insecure http:// link: ${href}`);
        continue;
      }

      if (href.startsWith("#")) {
        const frag = href.slice(1);
        if (frag && !idsByFile.get(file)?.has(frag)) errors.push(`link: ${rel} broken fragment ${href}`);
        continue;
      }

      // Resolve as a browser would: the route's trailing slash is significant, and
      // an absolute URL back to this origin is still an internal link.
      let url;
      try {
        url = new URL(href, new URL(route, ORIGIN));
      } catch {
        errors.push(`link: ${rel} unparseable href ${href}`);
        continue;
      }
      if (url.origin !== ORIGIN) {
        if (url.protocol !== "https:") errors.push(`link: ${rel} unsupported scheme in href ${href}`);
        continue;
      }

      const frag = href.split("#")[1];
      const target = resolveDistFile(distDir, url.pathname);
      if (!target) {
        errors.push(`link: ${rel} broken internal href ${href}`);
      } else if (frag && target.endsWith(".html") && !idsByFile.get(target)?.has(frag)) {
        errors.push(`link: ${rel} broken internal fragment ${href}`);
      }
    }
  }

  return {
    errors,
    stats: {
      pages: pageCount,
      unverifiedClaims: countUnverifiedClaims(claimsFile),
    },
  };
}

/**
 * Offline sabotage proof: every major check must fail red on planted defects,
 * and the negative controls beside them must stay clean.
 */
export async function selftest() {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const tmp = mkdtempSync(path.join(tmpdir(), "site-audit-canary-"));
  const dir = path.join(tmp, "dist");
  const blogDir = path.join(tmp, "blog");
  try {
    mkdirSync(path.join(dir, "writing"), { recursive: true });
    mkdirSync(blogDir);
    // One draft leaks by URL; the other's slug only appears as an ordinary word.
    writeFileSync(path.join(blogDir, "2026-01-01-leaked.md"), "---\ntitle: Leaked\ndraft: true\n---\n");
    writeFileSync(path.join(blogDir, "2026-01-02-trust.md"), "---\ntitle: Trust\ndraft: true\n---\n");
    writeFileSync(path.join(dir, "favicon.svg"), "<svg/>");
    writeFileSync(path.join(dir, "robots.txt"), "User-agent: *\nAllow: /\n");
    writeFileSync(
      path.join(dir, "llms.txt"),
      `See ${ORIGIN}/missing-from-llms\n- [Leaked](${ORIGIN}/writing/leaked): How systems earn trust.\n`,
    );
    writeFileSync(path.join(dir, "sitemap-index.xml"), "<sitemapindex/>");
    writeFileSync(path.join(dir, "writing", "sitemap.xml"), "<urlset/>");
    writeFileSync(
      path.join(dir, "writing", "rss.xml"),
      `<rss><channel><item><link>${ORIGIN}/writing/demo</link><guid isPermaLink="false">${ORIGIN}/writing/wrong/demo</guid></item></channel></rss>`,
    );
    writeFileSync(path.join(dir, "site.css"), ":root{--ink-ground:#151110;--bone:#E3D9C6;--bone-muted:#33302d}");
    writeFileSync(
      path.join(dir, "index.html"),
      `<!doctype html><html><head><title>T</title><script type="application/ld+json">{bad</script></head><body><nav><a href="/missing">x</a><a href="https://example.com" target="_blank">ext</a></nav><h1>H1</h1><h3>Skip</h3><svg></svg></body></html>`,
    );
    writeFileSync(
      path.join(dir, "writing", "index.html"),
      `<!doctype html><html lang="en"><head><title>T</title></head><body><script>console.log(1)</script></body></html>`,
    );

    // Links on a directory index route. "sibling" exists only at /writing/sibling,
    // so dropping the route's trailing slash inverts both relative-link results.
    const projects = path.join(dir, "writing", "projects");
    for (const target of [path.join(projects, "hexy"), path.join(dir, "writing", "sibling")]) {
      mkdirSync(target, { recursive: true });
      writeFileSync(path.join(target, "index.html"), "<!doctype html><html></html>");
    }
    writeFileSync(
      path.join(projects, "index.html"),
      `<!doctype html><html><body><a href="hexy">ok</a><a href="sibling">bad</a><a href="${ORIGIN}/writing/projects/hexy">ok</a><a href="${ORIGIN}/writing/missing">bad</a></body></html>`,
    );

    const { errors } = auditDist(dir, { blogDir });
    const mustCatch = [
      "contrast:",
      "robots.txt missing sitemap-index.xml",
      "llms.txt references missing path /missing-from-llms",
      "rss: guid drift",
      "duplicate <title>",
      "json-ld: index.html invalid JSON",
      "zero-js:",
      "skipped heading level",
      "<nav> missing aria-label",
      "<svg> must be aria-hidden",
      "missing rel=\"noopener noreferrer\"",
      "broken internal href /missing",
      "link: writing/projects/index.html broken internal href sibling",
      `link: writing/projects/index.html broken internal href ${ORIGIN}/writing/missing`,
      'draft leak: slug "leaked" found in llms.txt',
    ];
    const mustNotCatch = [
      "broken internal href hexy",
      `broken internal href ${ORIGIN}/writing/projects/hexy`,
      'draft leak: slug "trust"',
    ];
    return [
      ...mustCatch
        .filter((needle) => !errors.some((e) => e.includes(needle)))
        .map((needle) => `canary did not trigger: ${needle}`),
      ...mustNotCatch
        .filter((needle) => errors.some((e) => e.includes(needle)))
        .map((needle) => `false positive on negative control: ${needle}`),
    ];
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain && process.argv.includes("--selftest")) {
  const problems = await selftest();
  if (problems.length > 0) {
    for (const p of problems) console.error(`site audit gate SELFTEST FAILED: ${p}`);
    process.exit(1);
  }
  console.log("site audit gate selftest passed: all 15 planted defect classes caught, 3 negative controls clean");
  process.exit(0);
} else if (isMain) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const distDir = path.resolve(process.argv[2] ?? path.join(root, "dist"));
  const { errors, stats } = auditDist(distDir, {
    blogDir: path.join(root, "content", "blog"),
    claimsFile: path.join(root, "claims.yaml"),
  });
  if (errors.length > 0) {
    for (const e of errors) console.error(`site audit gate: ${e}`);
    console.error(`site audit gate: ${errors.length} failure(s) across ${stats.pages} page(s)`);
    process.exit(1);
  }
  const unverifiedNote =
    stats.unverifiedClaims === null ? "" : ` (${stats.unverifiedClaims} claims remain verified: false for manual review)`;
  console.log(`site audit gate: clean — ${stats.pages} pages passed SEO/JSON-LD/a11y/link/zero-JS/OPSEC checks${unverifiedNote}`);
}
