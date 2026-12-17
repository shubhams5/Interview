#!/usr/bin/env node
/**
 * Fail if any git-tracked file contains a term from private-data/terms.txt.
 *
 * Local:
 *   mkdir -p private-data
 *   cp docs/privacy-terms.example.txt private-data/terms.txt
 *   # edit terms, then:
 *   node scripts/privacy-scan.mjs
 *
 * CI: run only when private-data/terms.txt exists (skipped on public clones).
 * Exit 0 when terms file missing.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const TERMS_PATH = path.join(root, "private-data", "terms.txt");

const SKIP_EXT = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".icns",
  ".svg",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".pdf",
  ".zip",
  ".gz",
  ".lock",
]);

function loadTerms(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const terms = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    terms.push(t);
  }
  return terms;
}

function listTrackedFiles() {
  const out = execSync("git ls-files -z", { cwd: root, encoding: "buffer" });
  return out
    .toString("utf8")
    .split("\0")
    .map((s) => s.trim())
    .filter(Boolean);
}

function main() {
  if (!fs.existsSync(TERMS_PATH)) {
    console.log("privacy-scan: skip (no private-data/terms.txt)");
    process.exit(0);
  }

  const terms = loadTerms(TERMS_PATH);
  if (!terms.length) {
    console.log("privacy-scan: skip (terms.txt empty)");
    process.exit(0);
  }

  const lowerTerms = terms.map((t) => ({ raw: t, low: t.toLowerCase() }));
  const files = listTrackedFiles();
  const hits = [];

  for (const rel of files) {
    const ext = path.extname(rel).toLowerCase();
    if (SKIP_EXT.has(ext)) continue;
    // Never scan the example template as a hit source of placeholders only — still scan real docs
    const abs = path.join(root, rel);
    let text;
    try {
      const buf = fs.readFileSync(abs);
      if (buf.includes(0)) continue; // binary-ish
      text = buf.toString("utf8");
    } catch {
      continue;
    }
    const low = text.toLowerCase();
    for (const { raw, low: term } of lowerTerms) {
      if (!term) continue;
      const idx = low.indexOf(term);
      if (idx === -1) continue;
      const line = text.slice(0, idx).split(/\r?\n/).length;
      hits.push({ file: rel, term: raw, line });
    }
  }

  if (hits.length) {
    console.error(`privacy-scan FAIL — ${hits.length} hit(s):`);
    for (const h of hits.slice(0, 50)) {
      console.error(`  ${h.file}:${h.line}  term=${JSON.stringify(h.term)}`);
    }
    if (hits.length > 50) console.error(`  … +${hits.length - 50} more`);
    process.exit(1);
  }

  console.log(
    `privacy-scan OK — ${files.length} tracked file(s), ${terms.length} term(s)`,
  );
}

main();
