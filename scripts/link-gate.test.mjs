// Tests for the external link gate. None of these touch the network: requests go
// to an injected fetcher or a loopback server. The cases that matter most are the
// ones a lenient checker gets wrong silently — a skipped host counted as passed,
// a HEAD-refusing server read as dead, and a dead link that does not fail the run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BOT_BLOCKED_HOSTS,
  HEAD_FALLBACK_STATUSES,
  botBlockedReason,
  checkAll,
  checkUrl,
  collect,
  extractFromMarkdown,
  extractFromYaml,
  runGate,
  summarize,
  trimUrl,
} from "./link-gate.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./link-gate.mjs", import.meta.url));
const quiet = () => {};

/** A fetcher that answers from a table keyed by `METHOD url`, recording every call. */
function fakeFetch(table) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push(`${init.method} ${url}`);
    const answer = table[`${init.method} ${url}`] ?? table[url];
    if (answer instanceof Error) throw answer;
    return { status: answer ?? 404, body: null };
  };
  return { impl, calls };
}

/** A scratch repo with content/ and claims.yaml; returns its root. */
function scratch(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "link-gate-test-"));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), body);
  }
  return dir;
}

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

test("extracts Markdown links, autolinks, bare URLs and frontmatter, with lines", () => {
  const md = [
    "---",
    'href: "https://a.example/front"',
    "---",
    "See [the docs](https://b.example/docs) and <https://c.example/auto>.",
    "Bare https://d.example/bare, then **[bold](https://e.example/x)**.",
  ].join("\n");
  assert.deepEqual(extractFromMarkdown(md), [
    { url: "https://a.example/front", line: 2 },
    { url: "https://b.example/docs", line: 4 },
    { url: "https://c.example/auto", line: 4 },
    { url: "https://d.example/bare", line: 5 },
    { url: "https://e.example/x", line: 5 },
  ]);
});

test("trailing punctuation and the closing paren of a link are not part of the URL", () => {
  assert.equal(trimUrl("https://x.example/a)."), "https://x.example/a");
  assert.equal(trimUrl("https://x.example/a)**"), "https://x.example/a");
  assert.equal(trimUrl("https://x.example/a,"), "https://x.example/a");
  // A balanced paren belongs to the URL.
  assert.equal(trimUrl("https://x.example/wiki/Foo_(bar))"), "https://x.example/wiki/Foo_(bar)");
});

test("query strings survive extraction intact", () => {
  assert.deepEqual(extractFromMarkdown("[Play](https://p.example/apps?id=com.x.app), more"), [
    { url: "https://p.example/apps?id=com.x.app", line: 1 },
  ]);
});

test("URLs inside fenced and inline code are not links and are not collected", () => {
  const md = [
    "Run `curl https://placeholder.example/api` first.",
    "```sh",
    "curl https://fenced.example/endpoint",
    "```",
    "Then read https://real.example/page.",
  ].join("\n");
  assert.deepEqual(extractFromMarkdown(md), [{ url: "https://real.example/page", line: 5 }]);
});

test("a scheme with no host is not a URL", () => {
  assert.deepEqual(extractFromMarkdown("the https://. prefix"), []);
});

test("extracts URLs from every YAML string, including block scalars, with exact lines", () => {
  const yaml = [
    "meta:",
    '  github: "https://g.example/user"',
    "projects:",
    "  - prose: |",
    "      First line of prose.",
    "      Cites [a source](https://s.example/src) here.",
    "    evidence:",
    "      - url: https://g.example/user",
    "count: 3",
  ].join("\n");
  assert.deepEqual(extractFromYaml(yaml), [
    { url: "https://g.example/user", line: 2 },
    { url: "https://s.example/src", line: 6 },
    { url: "https://g.example/user", line: 8 },
  ]);
});

test("malformed YAML throws rather than being half-read", () => {
  assert.throws(() => extractFromYaml("a: [unclosed\nb: c"), /malformed YAML/);
});

test("collect deduplicates across files and keeps every file:line reference", () => {
  const dir = scratch({
    "content/one.md": "[x](https://dup.example/a)\n",
    "content/nested/two.md": "\n\nalso https://dup.example/a and https://solo.example/b\n",
    "claims.yaml": 'url: "https://dup.example/a"\n',
  });
  try {
    const urls = collect({ root: dir, contentDir: path.join(dir, "content"), claimsFile: path.join(dir, "claims.yaml") });
    assert.deepEqual([...urls.keys()].sort(), ["https://dup.example/a", "https://solo.example/b"]);
    assert.deepEqual(urls.get("https://dup.example/a"), [
      "content/nested/two.md:3",
      "content/one.md:1",
      "claims.yaml:1",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the real content and claims.yaml yield URLs from both sources", () => {
  const urls = collect({ root: ROOT, contentDir: path.join(ROOT, "content"), claimsFile: path.join(ROOT, "claims.yaml") });
  assert.ok(urls.size > 0, "a gate that checks nothing is not a gate");
  const refs = [...urls.values()].flat();
  assert.ok(refs.some((r) => r.startsWith("content/")), "no URL found in content/");
  assert.ok(refs.some((r) => r.startsWith("claims.yaml:")), "no URL found in claims.yaml");
  for (const url of urls.keys()) assert.match(url, /^https?:\/\/[^\s]+$/);
});

// ---------------------------------------------------------------------------
// Bot-blocked hosts
// ---------------------------------------------------------------------------

test("every bot-blocked host carries a human-readable reason", () => {
  assert.ok(BOT_BLOCKED_HOSTS.length > 0);
  for (const { host, reason } of BOT_BLOCKED_HOSTS) {
    assert.match(host, /^[a-z0-9.-]+$/, `bad host ${host}`);
    assert.ok(typeof reason === "string" && reason.length > 10, `${host} has no reason`);
  }
});

test("bot-blocked matching covers subdomains but not lookalikes", () => {
  assert.ok(botBlockedReason("https://www.linkedin.com/in/someone"));
  assert.ok(botBlockedReason("https://x.com/someone"));
  assert.equal(botBlockedReason("https://notlinkedin.com/page"), null);
  assert.equal(botBlockedReason("https://box.com/page"), null, "x.com must not match box.com");
});

test("a bot-blocked URL is skipped, never requested, and never counted as passed", async () => {
  const { impl, calls } = fakeFetch({});
  const urls = new Map([["https://www.linkedin.com/in/someone", ["content/a.md:1"]]]);
  const [r] = await checkAll(urls, { fetchImpl: impl });
  assert.equal(r.status, "skipped");
  assert.match(r.detail, /bot-blocked/);
  assert.deepEqual(calls, [], "a skipped host must not be requested");
  assert.deepEqual(summarize([r]), { passed: 0, skipped: 1, failed: 0 });
});

test("a run with only skipped URLs fails closed: nothing was actually checked", async () => {
  const dir = scratch({ "content/a.md": "https://x.com/someone\n", "claims.yaml": "a: b\n" });
  try {
    const { exitCode, tally } = await runGate({ root: dir, fetchImpl: fakeFetch({}).impl, log: quiet, error: quiet });
    assert.equal(exitCode, 1);
    assert.deepEqual(tally, { passed: 0, skipped: 1, failed: 0 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Checking
// ---------------------------------------------------------------------------

test("a healthy HEAD passes without a GET", async () => {
  const { impl, calls } = fakeFetch({ "HEAD https://ok.example/": 200 });
  const r = await checkUrl("https://ok.example/", { fetchImpl: impl });
  assert.deepEqual([r.status, r.method, r.code], ["passed", "HEAD", 200]);
  assert.deepEqual(calls, ["HEAD https://ok.example/"]);
});

test("HEAD refused with 405, 403 or 501 falls back to GET", async () => {
  assert.deepEqual([...HEAD_FALLBACK_STATUSES].sort(), [403, 405, 501]);
  for (const refused of HEAD_FALLBACK_STATUSES) {
    const url = `https://h${refused}.example/`;
    const { impl, calls } = fakeFetch({ [`HEAD ${url}`]: refused, [`GET ${url}`]: 200 });
    const r = await checkUrl(url, { fetchImpl: impl });
    assert.deepEqual([r.status, r.method], ["passed", "GET"], `HEAD ${refused}`);
    assert.deepEqual(calls, [`HEAD ${url}`, `GET ${url}`]);
  }
});

test("a GET fallback that also fails is reported failed with the GET status", async () => {
  const url = "https://gone.example/";
  const { impl } = fakeFetch({ [`HEAD ${url}`]: 405, [`GET ${url}`]: 410 });
  const r = await checkUrl(url, { fetchImpl: impl });
  assert.deepEqual([r.status, r.method, r.code], ["failed", "GET", 410]);
});

test("404 and 500 fail without a GET retry", async () => {
  for (const code of [404, 500]) {
    const url = `https://e${code}.example/`;
    const { impl, calls } = fakeFetch({ [`HEAD ${url}`]: code });
    const r = await checkUrl(url, { fetchImpl: impl });
    assert.deepEqual([r.status, r.code], ["failed", code]);
    assert.equal(calls.length, 1);
  }
});

test("a DNS or network error fails, naming the cause", async () => {
  const err = Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
  const { impl } = fakeFetch({ "https://nxdomain.example/": err });
  const r = await checkUrl("https://nxdomain.example/", { fetchImpl: impl });
  assert.equal(r.status, "failed");
  assert.equal(r.detail, "ENOTFOUND");
});

test("requests carry the gate's User-Agent, follow redirects and are time-limited", async () => {
  let seen;
  await checkUrl("https://ua.example/", {
    fetchImpl: async (_url, init) => {
      seen = init;
      return { status: 200, body: null };
    },
  });
  assert.match(seen.headers["user-agent"], /link-gate/);
  assert.equal(seen.redirect, "follow");
  assert.ok(seen.signal instanceof AbortSignal);
});

// ---------------------------------------------------------------------------
// Against a loopback server: real fetch, real sockets, no network
// ---------------------------------------------------------------------------

test("against a loopback server: redirects followed, a hang times out, the gate exits 1", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/ok") res.writeHead(200).end("ok");
    else if (req.url === "/moved") res.writeHead(302, { location: "/ok" }).end();
    else if (req.url === "/no-head") res.writeHead(req.method === "HEAD" ? 405 : 200).end();
    else if (req.url === "/boom") res.writeHead(500).end();
    else if (req.url === "/hang") return; // never answers
    else res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = scratch({
    "content/post.md": [
      `[ok](${base}/ok) [moved](${base}/moved) [no-head](${base}/no-head)`,
      `[boom](${base}/boom) [hang](${base}/hang) [missing](${base}/missing)`,
      "[profile](https://www.linkedin.com/in/someone)",
    ].join("\n"),
    "claims.yaml": `url: "${base}/ok"\n`,
  });
  try {
    const errors = [];
    const { exitCode, results, tally } = await runGate({
      root: dir,
      timeoutMs: 500,
      log: quiet,
      error: (m) => errors.push(m),
    });
    const by = Object.fromEntries(results.map((r) => [r.url.replace(base, ""), r]));
    assert.equal(exitCode, 1);
    assert.equal(by["/ok"].status, "passed");
    assert.equal(by["/moved"].status, "passed");
    assert.deepEqual([by["/no-head"].status, by["/no-head"].method], ["passed", "GET"]);
    assert.deepEqual([by["/boom"].status, by["/boom"].code], ["failed", 500]);
    assert.deepEqual([by["/missing"].status, by["/missing"].code], ["failed", 404]);
    assert.deepEqual([by["/hang"].status, by["/hang"].detail], ["failed", "timeout after 500ms"]);
    assert.equal(by["https://www.linkedin.com/in/someone"].status, "skipped");
    assert.deepEqual(tally, { passed: 3, skipped: 1, failed: 3 });
    assert.deepEqual(by["/ok"].refs, ["content/post.md:1", "claims.yaml:1"]);
    assert.ok(errors.some((m) => m.includes(`${base}/missing`) && m.includes("content/post.md:2")),
      "a failure must name the file and line it came from");
  } finally {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an empty source tree fails closed", async () => {
  const dir = scratch({ "content/a.md": "no links here\n", "claims.yaml": "a: b\n" });
  try {
    const { exitCode } = await runGate({ root: dir, fetchImpl: fakeFetch({}).impl, log: quiet, error: quiet });
    assert.equal(exitCode, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("missing sources fail closed", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "link-gate-test-"));
  try {
    const { exitCode } = await runGate({ root: dir, fetchImpl: fakeFetch({}).impl, log: quiet, error: quiet });
    assert.equal(exitCode, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--selftest passes offline", () => {
  const r = spawnSync(process.execPath, [SCRIPT, "--selftest"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /selftest passed/);
});
