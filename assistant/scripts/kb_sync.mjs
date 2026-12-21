#!/usr/bin/env node
/**
 * Single source of truth: data/questions.v2.json
 * Generates: data/kb/records.jsonl (+ copy to assistant/public/kb/ for Vite).
 *
 * Usage:
 *   node scripts/kb_sync.mjs          # regenerate
 *   node scripts/kb_sync.mjs --check  # exit 1 if stale
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const assistantRoot = path.resolve(__dirname, "..");

const V2_PATH = path.join(root, "data/questions.v2.json");
const ALIAS_MAP_PATH = path.join(root, "data/id-aliases.json");
const ALIAS_OVERLAY_PATH = path.join(root, "data/kb/aliases-overlay.json");
const PRIVATE_DIR = path.join(root, "private-data");
const OUT_DIR = path.join(root, "data/kb");
const OUT_PATH = path.join(OUT_DIR, "records.jsonl");
const META_PATH = path.join(OUT_DIR, "records.meta.json");
const ORPHAN_PATH = path.join(OUT_DIR, "orphan-report.json");
const PUBLIC_DIR = path.join(assistantRoot, "public/kb");
const PUBLIC_PATH = path.join(PUBLIC_DIR, "records.jsonl");

const checkOnly = process.argv.includes("--check");

/**
 * Optional private question packs (gitignored). Absent folder → no-op.
 * Accepts: *.json arrays, { questions: [] } wrappers, *.jsonl record lines.
 * Same id as public → private row wins.
 */
function loadPrivateQuestionRows() {
  if (!fs.existsSync(PRIVATE_DIR)) return { rows: [], files: [] };
  const rows = [];
  const files = [];
  for (const name of fs.readdirSync(PRIVATE_DIR)) {
    if (name === "terms.txt" || name.startsWith(".")) continue;
    const p = path.join(PRIVATE_DIR, name);
    let st;
    try {
      st = fs.statSync(p);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    const tag = (row) => {
      if (row && typeof row === "object") {
        rows.push({ ...row, _privateFile: name });
      }
    };
    if (name.endsWith(".json")) {
      const data = readJson(p, null);
      if (Array.isArray(data)) {
        data.forEach(tag);
        files.push(name);
      } else if (data && Array.isArray(data.questions)) {
        data.questions.forEach(tag);
        files.push(name);
      }
    } else if (name.endsWith(".jsonl")) {
      for (const rec of loadJsonl(p)) {
        if (rec && (rec.question || rec.answer)) tag(rec);
      }
      files.push(name);
    }
  }
  return { rows, files };
}

function mapDifficulty(d) {
  if (!d) return "intermediate";
  const x = String(d).toLowerCase();
  if (x === "medium") return "intermediate";
  if (x === "easy" || x === "basic") return "basic";
  if (x === "hard" || x === "advanced") return "advanced";
  return d;
}

function makeId(topic, question) {
  const base = `${topic}-${question}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  let h = 2166136261;
  const s = `${topic}|${question}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${base}-${(h >>> 0).toString(36)}`;
}

function readJson(p, fallback) {
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function loadJsonl(p) {
  if (!fs.existsSync(p)) return [];
  const out = [];
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    out.push(JSON.parse(line));
  }
  return out;
}

function contentHash(records) {
  const h = crypto.createHash("sha256");
  for (const r of records) {
    h.update(r.id);
    h.update("\0");
    h.update(r.question || "");
    h.update("\0");
    h.update(r.answer || "");
    h.update("\0");
    h.update(JSON.stringify(r.aliases || []));
    h.update("\n");
  }
  return h.digest("hex");
}

function rowToRecord(row, prevById, oldIdsForNew, overlay, sourceFile) {
  const topic = row.topic || row.category || "General";
  const question = String(row.question || "").trim();
  const answer = String(row.answer || "").trim();
  if (!question || !answer) return null;
  const id = row.id || makeId(topic, question);

  const aliases = new Set();
  for (const a of row.aliases || []) {
    if (a) aliases.add(String(a));
  }
  const prev = prevById.get(id);
  if (prev) {
    for (const a of prev.aliases || []) {
      if (a) aliases.add(String(a));
    }
  }
  for (const oldId of oldIdsForNew.get(id) || []) {
    const oldRec = prevById.get(oldId);
    if (!oldRec) continue;
    for (const a of oldRec.aliases || []) {
      if (a) aliases.add(String(a));
    }
    const oq = String(oldRec.question || "").trim();
    if (oq && oq !== question) aliases.add(oq);
  }
  for (const a of overlay[id] || []) {
    if (a) aliases.add(String(a));
  }

  const fromPrivate = sourceFile.startsWith("private-data/");
  return {
    id,
    question,
    answer,
    topic,
    subtopics: row.category ? [row.category] : row.subtopics || [],
    category: row.category || undefined,
    difficulty: mapDifficulty(row.difficulty),
    tags: row.tags || [],
    aliases: [...aliases],
    codeExamples: row.code?.trim()
      ? [{ code: row.code.trim(), language: "text" }]
      : row.codeExamples || [],
    code: row.code || undefined,
    references: row.references || [],
    source: {
      title: row.source || path.basename(sourceFile),
      file: sourceFile.replace(/\\/g, "/"),
      importedAt: new Date().toISOString(),
      license: fromPrivate ? "private" : "internal",
      licenseVerified: true,
    },
    version: 3,
    status: "active",
    companies: row.companies || [],
    createdAt: row.createdAt || undefined,
    updatedAt: row.updatedAt || undefined,
  };
}

function buildRecords() {
  const rows = readJson(V2_PATH, null);
  if (!Array.isArray(rows)) throw new Error("questions.v2.json must be an array");

  const idAliases = readJson(ALIAS_MAP_PATH, {});
  const overlay = readJson(ALIAS_OVERLAY_PATH, {});
  const previous = loadJsonl(OUT_PATH);
  const prevById = new Map(previous.map((r) => [r.id, r]));

  // Reverse: newId → list of old ids that map here (for alias merge)
  const oldIdsForNew = new Map();
  for (const [oldId, newId] of Object.entries(idAliases)) {
    if (!oldIdsForNew.has(newId)) oldIdsForNew.set(newId, []);
    oldIdsForNew.get(newId).push(oldId);
  }

  const byId = new Map();
  for (const row of rows) {
    const rec = rowToRecord(
      row,
      prevById,
      oldIdsForNew,
      overlay,
      "data/questions.v2.json",
    );
    if (rec) byId.set(rec.id, rec);
  }

  const { rows: privateRows, files: privateFiles } = loadPrivateQuestionRows();
  let privateMerged = 0;
  for (const row of privateRows) {
    const src = `private-data/${row._privateFile || "pack"}`;
    const rec = rowToRecord(row, prevById, oldIdsForNew, overlay, src);
    if (!rec) continue;
    byId.set(rec.id, rec);
    privateMerged += 1;
  }

  const records = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  const v2Ids = new Set(records.map((r) => r.id));

  // Orphans: previous KB ids not in v2/private and not mapped by id-aliases
  const orphans = [];
  for (const prev of previous) {
    if (v2Ids.has(prev.id)) continue;
    const mapped = idAliases[prev.id];
    if (mapped && v2Ids.has(mapped)) continue;
    orphans.push({
      id: prev.id,
      question: prev.question,
      topic: prev.topic,
      mappedTo: mapped || null,
      reason: mapped
        ? `id-aliases target missing from questions.v2.json: ${mapped}`
        : "no entry in data/id-aliases.json",
    });
  }

  return { records, orphans, idAliases, privateFiles, privateMerged };
}

function writeOutputs(records, orphans, privateMeta = {}) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const body = records.map((r) => JSON.stringify(r)).join("\n") + "\n";
  fs.writeFileSync(OUT_PATH, body, "utf8");

  const meta = {
    source: "data/questions.v2.json",
    privateFiles: privateMeta.privateFiles || [],
    privateMerged: privateMeta.privateMerged || 0,
    count: records.length,
    ids: records.map((r) => r.id),
    contentHash: contentHash(records),
    generatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2) + "\n", "utf8");

  // Keep prior orphan report when this sync has none (post-migration runs)
  if (orphans.length || !fs.existsSync(ORPHAN_PATH)) {
    fs.writeFileSync(
      ORPHAN_PATH,
      JSON.stringify(
        {
          count: orphans.length,
          note:
            "Previous KB ids absent from questions.v2.json and not mapped in id-aliases.json. Add mappings or accept removal.",
          orphans,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
  }

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(PUBLIC_PATH, body, "utf8");

  return meta;
}

export function checkStale({ exitOnFail = true } = {}) {
  if (!fs.existsSync(OUT_PATH) || !fs.existsSync(META_PATH) || !fs.existsSync(PUBLIC_PATH)) {
    console.error("kb:check FAIL — missing data/kb/records.jsonl, records.meta.json, or public copy; run kb:sync");
    if (exitOnFail) process.exit(1);
    return { ok: false, count: 0 };
  }
  const { records, orphans } = buildRecords();
  const expectedHash = contentHash(records);
  const meta = readJson(META_PATH, {});
  const onDisk = loadJsonl(OUT_PATH);
  const publicDisk = loadJsonl(PUBLIC_PATH);
  const diskHash = contentHash(onDisk);
  const publicHash = contentHash(publicDisk);
  const diskIds = onDisk.map((r) => r.id).sort().join(",");
  const expectIds = records.map((r) => r.id).sort().join(",");

  let ok = true;
  if (onDisk.length !== records.length) {
    console.error(
      `kb:check FAIL — count ${onDisk.length} != expected ${records.length}`
    );
    ok = false;
  }
  if (diskIds !== expectIds) {
    console.error("kb:check FAIL — id set drift vs questions.v2.json");
    ok = false;
  }
  if (diskHash !== expectedHash || meta.contentHash !== expectedHash || publicHash !== expectedHash) {
    console.error("kb:check FAIL — content hash stale; run npm run kb:sync");
    ok = false;
  }
  if (orphans.length) {
    console.warn(
      `kb:check WARN — ${orphans.length} unmapped orphan id(s); see data/kb/orphan-report.json`
    );
  }
  if (!ok) {
    if (exitOnFail) process.exit(1);
    return { ok: false, count: onDisk.length };
  }
  console.log(
    `kb:check OK — ${records.length} records, hash=${expectedHash.slice(0, 12)}…`
  );
  return { ok: true, count: records.length };
}

function sync() {
  const { records, orphans, privateFiles, privateMerged } = buildRecords();
  const meta = writeOutputs(records, orphans, { privateFiles, privateMerged });
  console.log(
    `kb:sync wrote ${meta.count} records → ${path.relative(root, OUT_PATH)}`
  );
  console.log(`public copy → ${path.relative(root, PUBLIC_PATH)}`);
  if (privateMerged) {
    console.log(
      `private-data merge: ${privateMerged} row(s) from [${(privateFiles || []).join(", ")}]`
    );
  }
  console.log(`contentHash=${meta.contentHash}`);
  if (orphans.length) {
    console.warn(
      `WARN: ${orphans.length} previous KB id(s) not in questions.v2.json and not mapped in id-aliases.json:`
    );
    for (const o of orphans) {
      console.warn(`  - ${o.id}: ${o.reason}`);
    }
    console.warn(`Full report: ${path.relative(root, ORPHAN_PATH)}`);
    console.warn(
      "These ids were not silently kept. Add mappings to data/id-aliases.json if they should merge into a live id."
    );
  } else {
    console.log("No unmapped orphan ids.");
  }
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  if (checkOnly) checkStale();
  else sync();
}
