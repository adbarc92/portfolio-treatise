import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  auditDist,
  contrastRatio,
  findPngMetadataChunks,
  readDraftSlugs,
  selftest,
} from "./site-audit-gate.mjs";

test("selftest catches all 12 planted defect classes", async () => {
  const problems = await selftest();
  assert.deepEqual(problems, []);
});

test("contrastRatio matches WCAG AA expectations for design tokens", () => {
  assert.ok(contrastRatio("#E3D9C6", "#151110") > 12, "bone on ink should exceed 12:1");
  assert.ok(contrastRatio("#8F8574", "#151110") > 4.5, "bone-muted on ink should exceed 4.5:1");
  assert.ok(contrastRatio("#8C3B32", "#151110") < 3, "oxblood on ink fails AA text contrast");
});

test("findPngMetadataChunks flags eXIf/caBX/iTXt and allows clean PNGs", () => {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const chunk = (type, payload) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(payload.length, 0);
    const crc = Buffer.alloc(4);
    return Buffer.concat([len, Buffer.from(type, "latin1"), payload, crc]);
  };
  const clean = Buffer.concat([sig, chunk("IHDR", Buffer.alloc(13)), chunk("IEND", Buffer.alloc(0))]);
  assert.deepEqual(findPngMetadataChunks(clean), []);
  const dirty = Buffer.concat([sig, chunk("IHDR", Buffer.alloc(13)), chunk("caBX", Buffer.from("c2pa")), chunk("IEND", Buffer.alloc(0))]);
  assert.deepEqual(findPngMetadataChunks(dirty), ["caBX"]);
});

test("readDraftSlugs extracts draft: true essays only", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "draft-slugs-"));
  try {
    writeFileSync(path.join(dir, "2026-10-01-live.md"), "---\ntitle: Live\n---\nBody\n");
    writeFileSync(path.join(dir, "2026-10-02-hidden.md"), "---\ntitle: Hidden\ndraft: true\n---\nBody\n");
    assert.deepEqual(readDraftSlugs(dir), ["hidden"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("auditDist fails closed on missing dir and catches leaked draft slugs", () => {
  const missing = auditDist(path.join(tmpdir(), "does-not-exist-audit-xyz"));
  assert.ok(missing.errors.length > 0);

  const dir = mkdtempSync(path.join(tmpdir(), "draft-leak-"));
  const blogDir = path.join(dir, "blog");
  const distDir = path.join(dir, "dist");
  try {
    mkdirSync(path.join(distDir, "writing", "secret-draft"), { recursive: true });
    mkdirSync(blogDir, { recursive: true });
    writeFileSync(path.join(blogDir, "2026-10-02-secret-draft.md"), "---\ntitle: Secret\ndraft: true\n---\n");
    writeFileSync(path.join(distDir, "writing", "secret-draft", "index.html"), "<html></html>");
    writeFileSync(path.join(distDir, "llms.txt"), "secret-draft");
    const res = auditDist(distDir, { blogDir });
    assert.ok(res.errors.some((e) => e.includes("draft leak: built page dist/writing/secret-draft/index.html")));
    assert.ok(res.errors.some((e) => e.includes("draft leak: slug \"secret-draft\" found in llms.txt")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
