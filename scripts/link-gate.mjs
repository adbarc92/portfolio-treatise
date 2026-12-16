// External link gate over SOURCE (content/**/*.md and claims.yaml). Fail-closed:
// unreadable sources, a malformed claims.yaml, nothing to check, or any dead URL
// (4xx/5xx, DNS or network error, timeout) → exit 1.
//
// Every claim on this site is cited to a URL, and a citation that 404s reads to a
// reviewer exactly like a claim with no evidence at all. Nothing else notices:
// the build passes, the content gate passes, and the page renders. Links rot
// after the fact, so this gate runs on demand (`npm run links`) against the live
// web, and its --selftest proves the checker offline against a loopback server.
//
// Some hosts refuse automated clients outright, whatever the page's real state.
// Those are listed in BOT_BLOCKED_HOSTS, each with the reason, and every URL on
// them is reported as SKIPPED. A skip is never counted as a pass: the summary
// keeps the two apart, so "checked" never quietly means "assumed".
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { LineCounter, parseDocument, visit } from "yaml";

/**
 * Hosts that answer automated requests with an error regardless of whether the
 * page exists. Checking them would only ever produce a false red, so they are
 * skipped by name — and said to be skipped. Adding an entry is a claim that the
 * host blocks bots, not that the link is fine: say why.
 *
 * A host matches itself and any subdomain (`linkedin.com` covers `www.linkedin.com`).
 */
export const BOT_BLOCKED_HOSTS = [
  { host: "linkedin.com", reason: "answers non-browser clients with HTTP 999 or a login wall" },
  { host: "x.com", reason: "serves a JavaScript-only shell and rejects or rate-limits unauthenticated clients" },
  { host: "twitter.com", reason: "redirects to x.com, which rejects unauthenticated clients" },
  { host: "instagram.com", reason: "redirects anonymous clients to a login wall" },
  { host: "facebook.com", reason: "redirects anonymous clients to a login wall or answers 400" },
  {
    host: "npmjs.com",
    reason: "the website answers 403 to automated clients for real and nonexistent packages alike (the registry API does not)",
  },
];

export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_CONCURRENCY = 8;
export const USER_AGENT = "treatise-link-gate/1.0 (automated external link checker)";

/** Statuses on which a HEAD is retried as a GET: the server dislikes HEAD, not the page. */
export const HEAD_FALLBACK_STATUSES = new Set([403, 405, 501]);

/** The reason a URL's host is on the bot-blocked list, or null. */
export function botBlockedReason(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const entry = BOT_BLOCKED_HOSTS.find((e) => host === e.host || host.endsWith(`.${e.host}`));
  return entry ? entry.reason : null;
}

// A URL runs until whitespace or a character that cannot appear unescaped in one
// and that Markdown, HTML or YAML uses to close around it.
const URL_RE = /https?:\/\/[^\s<>"'`[\]{}|\\^]+/g;
const TRAILING_PUNCTUATION = new Set([".", ",", ";", ":", "!", "?", "*", "_", "~"]);

const count = (s, ch) => s.split(ch).length - 1;

/**
 * Strip what prose wraps a URL in: sentence punctuation, emphasis markers, and the
 * `)` that closes a Markdown link. A `)` is kept when it balances a `(` inside the
 * URL itself, which is how a Wikipedia-style `Foo_(bar)` survives.
 */
export function trimUrl(raw) {
  let u = raw;
  for (;;) {
    const last = u.at(-1);
    if (TRAILING_PUNCTUATION.has(last)) u = u.slice(0, -1);
    else if (last === ")" && count(u, ")") > count(u, "(")) u = u.slice(0, -1);
    else return u;
  }
}

/** Every http(s) URL in one line of text, with the column it starts at. */
function urlsInText(text) {
  const out = [];
  for (const m of text.matchAll(URL_RE)) {
    const url = trimUrl(m[0]);
    try {
      if (!new URL(url).hostname) continue;
    } catch {
      continue;
    }
    out.push({ url, index: m.index });
  }
  return out;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * URLs in a Markdown file, frontmatter included, each with its 1-based line.
 *
 * Code is skipped — fenced blocks and inline spans. Code is quoted literal text,
 * not a link a reader follows, and it is where placeholder endpoints live.
 */
export function extractFromMarkdown(text) {
  const out = [];
  let fence = null;
  text.split(/\r?\n/).forEach((line, i) => {
    const f = line.match(FENCE);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      return;
    }
    if (f) {
      fence = f[1];
      return;
    }
    const prose = line.replace(/(`+)[\s\S]*?\1/g, (s) => " ".repeat(s.length));
    for (const { url } of urlsInText(prose)) out.push({ url, line: i + 1 });
  });
  return out;
}

/**
 * URLs in every string scalar of a YAML document, each with its 1-based line.
 * Parsed rather than grepped so a malformed claims.yaml fails the gate instead
 * of being half-read.
 */
export function extractFromYaml(text) {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  if (doc.errors.length > 0) throw new Error(`malformed YAML: ${doc.errors[0].message}`);
  const out = [];
  visit(doc, {
    Scalar(_key, node) {
      if (typeof node.value !== "string") return;
      const [start, , end] = node.range ?? [0, 0, 0];
      for (const { url } of urlsInText(node.value)) {
        // The URL's own position in the source gives the exact line, even inside a
        // multi-line block scalar; the scalar's start is the fallback.
        const at = text.indexOf(url, start);
        const offset = at !== -1 && at < end ? at : start;
        out.push({ url, line: lineCounter.linePos(offset).line });
      }
    },
  });
  return out;
}

/** @param {string} dir @returns {string[]} */
function walkMarkdown(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walkMarkdown(p));
    else if (p.endsWith(".md")) out.push(p);
  }
  return out;
}

/**
 * Every external URL under `contentDir` and in `claimsFile`, deduplicated, each
 * mapped to the `file:line` references it was found at (paths relative to `root`).
 *
 * @returns {Map<string, string[]>}
 */
export function collect({ root, contentDir, claimsFile }) {
  /** @type {Map<string, string[]>} */
  const urls = new Map();
  const rel = (p) => path.relative(root, p).split(path.sep).join("/");
  const add = (file, found) => {
    for (const { url, line } of found) {
      if (!urls.has(url)) urls.set(url, []);
      urls.get(url).push(`${rel(file)}:${line}`);
    }
  };
  for (const file of walkMarkdown(contentDir)) add(file, extractFromMarkdown(readFileSync(file, "utf8")));
  add(claimsFile, extractFromYaml(readFileSync(claimsFile, "utf8")));
  return urls;
}

/** Why a request failed, in the words an operator would search for. */
function describeError(err, timeoutMs) {
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return `timeout after ${timeoutMs}ms`;
  return err?.cause?.code ?? err?.cause?.message ?? err?.message ?? String(err);
}

/**
 * Check one URL: HEAD first, GET when the server refuses HEAD, redirects followed.
 * 2xx/3xx passes; 4xx, 5xx, a network error or a timeout fails.
 *
 * @returns {Promise<{status: "passed"|"failed", code?: number, method: string, detail: string}>}
 */
export async function checkUrl(url, { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const request = async (method) => {
    const res = await fetchImpl(url, {
      method,
      redirect: "follow",
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Only the status matters; release the connection rather than download the page.
    await res.body?.cancel?.().catch(() => {});
    return res.status;
  };
  let method = "HEAD";
  try {
    let code = await request(method);
    if (HEAD_FALLBACK_STATUSES.has(code)) {
      method = "GET";
      code = await request(method);
    }
    const ok = code >= 200 && code < 400;
    return { status: ok ? "passed" : "failed", code, method, detail: `HTTP ${code}` };
  } catch (err) {
    return { status: "failed", method, detail: describeError(err, timeoutMs) };
  }
}

/** Run `fn` over `items` with at most `limit` in flight, preserving order. */
async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return out;
}

/**
 * Check every collected URL. Bot-blocked hosts are never requested: they come
 * back `skipped` with the listed reason.
 *
 * @param {Map<string, string[]>} urls
 */
export async function checkAll(urls, { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, concurrency = DEFAULT_CONCURRENCY } = {}) {
  return mapPool([...urls], concurrency, async ([url, refs]) => {
    const reason = botBlockedReason(url);
    if (reason) return { url, refs, status: "skipped", detail: `bot-blocked host: ${reason}` };
    return { url, refs, ...(await checkUrl(url, { fetchImpl, timeoutMs })) };
  });
}

/** Tally results. `skipped` is its own column and never folds into `passed`. */
export function summarize(results) {
  const tally = { passed: 0, skipped: 0, failed: 0 };
  for (const r of results) tally[r.status]++;
  return tally;
}

/**
 * The gate end to end: collect, check, report, and decide.
 *
 * @returns {Promise<{exitCode: 0|1, results: object[], tally: {passed: number, skipped: number, failed: number}}>}
 */
export async function runGate({
  root,
  contentDir = path.join(root, "content"),
  claimsFile = path.join(root, "claims.yaml"),
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  concurrency = DEFAULT_CONCURRENCY,
  log = console.log,
  error = console.error,
}) {
  let urls;
  try {
    urls = collect({ root, contentDir, claimsFile });
  } catch (e) {
    error(`link gate: cannot read sources: ${e.message}`);
    return { exitCode: 1, results: [], tally: { passed: 0, skipped: 0, failed: 0 } };
  }
  if (urls.size === 0) {
    error("link gate: no external URLs found — a gate that checks nothing fails the build");
    return { exitCode: 1, results: [], tally: { passed: 0, skipped: 0, failed: 0 } };
  }

  const results = await checkAll(urls, { fetchImpl, timeoutMs, concurrency });
  const tally = summarize(results);
  const where = (r) => r.refs.join(", ");

  for (const r of results.filter((r) => r.status === "skipped"))
    log(`link gate: SKIPPED ${r.url} — ${r.detail} (${where(r)})`);
  for (const r of results.filter((r) => r.status === "failed"))
    error(`link gate: FAILED ${r.url} — ${r.method} ${r.detail} (${where(r)})`);

  const line = `${tally.passed} passed, ${tally.skipped} skipped, ${tally.failed} failed of ${results.length} unique URLs`;
  if (tally.failed > 0) {
    error(`link gate: ${line} — dead links fail the gate`);
    return { exitCode: 1, results, tally };
  }
  if (tally.passed === 0) {
    error(`link gate: ${line} — nothing was actually checked, failing closed`);
    return { exitCode: 1, results, tally };
  }
  log(`link gate: clean — ${line}`);
  return { exitCode: 0, results, tally };
}

/**
 * Prove the gate offline: a loopback server stands in for the web, with a
 * healthy page, a HEAD-refusing page and a planted 404. The gate must pass the
 * first two, skip the bot-blocked host without counting it as passed, and fail
 * red on the 404.
 *
 * @returns {Promise<string[]>} problems found; empty means the gate is trustworthy
 */
export async function selftest() {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { createServer } = await import("node:http");

  const server = createServer((req, res) => {
    if (req.url === "/ok") res.writeHead(200).end("ok");
    else if (req.url === "/moved") res.writeHead(301, { location: "/ok" }).end();
    else if (req.url === "/no-head") res.writeHead(req.method === "HEAD" ? 405 : 200).end();
    else res.writeHead(404).end("not found");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const blocked = "https://www.linkedin.com/in/link-gate-canary";
  const dir = mkdtempSync(path.join(tmpdir(), "link-canary-"));
  const problems = [];
  const quiet = () => {};

  const plant = (links) => {
    mkdirSync(path.join(dir, "content"), { recursive: true });
    writeFileSync(path.join(dir, "content", "post.md"), `---\nhref: "${base}/ok"\n---\n\n${links}\n`);
    writeFileSync(path.join(dir, "claims.yaml"), `evidence:\n  url: "${base}/ok"\n`);
  };

  try {
    plant(`[ok](${base}/ok), [moved](${base}/moved), [no head](${base}/no-head), [profile](${blocked}), [dead](${base}/planted-broken).`);
    const red = await runGate({ root: dir, timeoutMs: 5_000, log: quiet, error: quiet });
    const by = Object.fromEntries(red.results.map((r) => [r.url, r]));
    if (red.exitCode !== 1) problems.push(`planted broken URL did not fail the gate (exit ${red.exitCode})`);
    if (by[`${base}/planted-broken`]?.status !== "failed") problems.push("planted 404 was not reported failed");
    if (by[`${base}/ok`]?.status !== "passed") problems.push("healthy URL was not reported passed");
    if (by[`${base}/moved`]?.status !== "passed") problems.push("redirect to a healthy URL was not followed to a pass");
    if (by[`${base}/no-head`]?.status !== "passed" || by[`${base}/no-head`]?.method !== "GET")
      problems.push("HEAD-refusing URL did not fall back to GET and pass");
    if (by[blocked]?.status !== "skipped") problems.push("bot-blocked host was not reported skipped");
    if (red.tally.passed !== 3 || red.tally.skipped !== 1 || red.tally.failed !== 1)
      problems.push(`tally wrong: ${JSON.stringify(red.tally)} (a skip must never count as a pass)`);
    if (by[`${base}/ok`]?.refs.length !== 3) problems.push("duplicate URL was not merged across files");

    plant(`[ok](${base}/ok), [profile](${blocked}).`);
    const green = await runGate({ root: dir, timeoutMs: 5_000, log: quiet, error: quiet });
    if (green.exitCode !== 0) problems.push(`healthy fixture failed the gate (exit ${green.exitCode})`);
  } finally {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
  return problems;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain && process.argv.includes("--selftest")) {
  const problems = await selftest();
  if (problems.length > 0) {
    for (const p of problems) console.error(`link gate SELFTEST FAILED: ${p}`);
    process.exit(1);
  }
  console.log("link gate selftest passed: healthy passed, bot-blocked skipped (not passed), planted 404 failed red");
  process.exit(0);
} else if (isMain) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { exitCode } = await runGate({ root });
  process.exit(exitCode);
}
