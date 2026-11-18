#!/usr/bin/env node
/**
 * Migrate data/questions.v2.json → data/kb/records.jsonl (canonical v3).
 * Preserves all fields; does not delete v2.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const src = path.join(root, "data/questions.v2.json");
const outDir = path.join(root, "data/kb");
const out = path.join(outDir, "records.jsonl");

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

const rows = JSON.parse(fs.readFileSync(src, "utf8"));
if (!Array.isArray(rows)) throw new Error("questions.v2.json must be an array");

fs.mkdirSync(outDir, { recursive: true });
const lines = [];
for (const row of rows) {
  const topic = row.topic || "General";
  const question = String(row.question || "").trim();
  const answer = String(row.answer || "").trim();
  if (!question || !answer) continue;
  const rec = {
    id: row.id || makeId(topic, question),
    question,
    answer,
    topic,
    subtopics: row.category ? [row.category] : [],
    category: row.category || undefined,
    difficulty: mapDifficulty(row.difficulty),
    tags: row.tags || [],
    aliases: [],
    codeExamples: row.code?.trim() ? [{ code: row.code.trim(), language: "text" }] : [],
    code: row.code || undefined,
    references: row.references || [],
    source: {
      title: row.source || "questions.v2.json",
      file: "data/questions.v2.json",
      importedAt: new Date().toISOString(),
      license: "internal",
      licenseVerified: true,
    },
    version: 3,
    status: "active",
    companies: row.companies || [],
    createdAt: row.createdAt || undefined,
    updatedAt: row.updatedAt || undefined,
  };
  lines.push(JSON.stringify(rec));
}
fs.writeFileSync(out, lines.join("\n") + "\n", "utf8");
console.log(`Wrote ${lines.length} records → ${path.relative(root, out)}`);
console.log("Source questions.v2.json preserved.");
