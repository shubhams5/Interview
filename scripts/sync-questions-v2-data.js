#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");

const SOURCE_FILE = path.resolve(__dirname, "..", "data", "questions.v2.json");
const MIRROR_FILE = path.resolve(__dirname, "..", "data", "questions-v2-data.js");
const PRIVATE_DIR = path.resolve(__dirname, "..", "private-data");

function validateArray(data) {
  if (!Array.isArray(data)) {
    throw new Error("questions.v2.json must be an array.");
  }
}

/** Optional private packs (same rules as assistant/scripts/kb_sync.mjs). */
function loadPrivateRows() {
  if (!fs.existsSync(PRIVATE_DIR)) return [];
  const rows = [];
  for (const name of fs.readdirSync(PRIVATE_DIR)) {
    if (name === "terms.txt" || name.startsWith(".")) continue;
    const p = path.join(PRIVATE_DIR, name);
    if (!fs.statSync(p).isFile()) continue;
    if (name.endsWith(".json")) {
      const data = JSON.parse(fs.readFileSync(p, "utf8"));
      if (Array.isArray(data)) rows.push(...data);
      else if (data && Array.isArray(data.questions)) rows.push(...data.questions);
    } else if (name.endsWith(".jsonl")) {
      for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
        if (!line.trim()) continue;
        const rec = JSON.parse(line);
        if (rec && (rec.question || rec.answer)) rows.push(rec);
      }
    }
  }
  return rows;
}

function run() {
  try {
    const raw = fs.readFileSync(SOURCE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    validateArray(parsed);

    const byId = new Map();
    for (const row of parsed) {
      if (row && row.id) byId.set(row.id, row);
      else if (row) byId.set(JSON.stringify(row.question), row);
    }
    const privateRows = loadPrivateRows();
    for (const row of privateRows) {
      if (!row) continue;
      const key = row.id || JSON.stringify(row.question);
      byId.set(key, row);
    }
    const merged = [...byId.values()];

    const output = `window.QUESTIONS_V2_DATA = ${JSON.stringify(merged, null, 2)};\n`;
    fs.writeFileSync(MIRROR_FILE, output, "utf8");

    console.log(
      `Synced ${path.basename(MIRROR_FILE)} from ${path.basename(SOURCE_FILE)}` +
        ` with ${merged.length} records` +
        (privateRows.length ? ` (private merge ${privateRows.length})` : "") +
        ".",
    );
  } catch (error) {
    console.error(`Sync failed: ${error.message}`);
    process.exitCode = 1;
  }
}

run();
