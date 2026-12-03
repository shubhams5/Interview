#!/usr/bin/env node
// Applies a difficulty proposal to data/questions.v2.json by id.
//   node scripts/apply-difficulty.js [proposal.json] [--dry-run]
// Default proposal: data/difficulty-proposal.json. Only `difficulty` changes.
// Refuses (writes nothing) on unknown ids, duplicate ids or values outside Easy/Medium/Hard.
// After writing: curated order must be unchanged, mirror data/questions-v2-data.js is re-synced.

const fs = require("node:fs");
const path = require("node:path");
const { backupFile } = require("./lib/backup");
const { sortRecords } = require("./lib/curated-order");
const { mirrorTextFor, DIFFICULTIES } = require("./validate-questions-v2");

const DATA_DIR = path.resolve(__dirname, "..", "data");
const SOURCE_FILE = path.join(DATA_DIR, "questions.v2.json");
const MIRROR_FILE = path.join(DATA_DIR, "questions-v2-data.js");
const CONFIG_FILE = path.join(DATA_DIR, "sort-order.json");

function fail(lines) {
  console.error(["Not applied. Nothing written.", ...lines.map((line) => `  - ${line}`)].join("\n"));
  process.exit(1);
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const proposalFile = path.resolve(args.find((arg) => !arg.startsWith("--")) || path.join(DATA_DIR, "difficulty-proposal.json"));

let records;
let proposal;
let config;
try {
  records = readJson(SOURCE_FILE);
  proposal = readJson(proposalFile);
  config = readJson(CONFIG_FILE);
} catch (error) {
  fail([`cannot read input: ${error.message}`]);
}
if (!Array.isArray(records) || !Array.isArray(proposal)) fail(["questions file and proposal must both be JSON arrays."]);

const byId = new Map(records.map((record) => [record.id, record]));
const proposed = new Map();
const problems = [];
proposal.forEach((row, index) => {
  if (!row || typeof row !== "object" || typeof row.id !== "string") return problems.push(`row ${index}: missing id.`);
  if (!byId.has(row.id)) return problems.push(`row ${index}: unknown id "${row.id}".`);
  if (!DIFFICULTIES.includes(row.proposed)) return problems.push(`row ${index} (${row.id}): proposed "${row.proposed}" must be one of ${DIFFICULTIES.join(", ")}.`);
  if (proposed.has(row.id)) return problems.push(`row ${index}: duplicate id "${row.id}".`);
  proposed.set(row.id, row);
});
if (problems.length) fail(problems.slice(0, 20).concat(problems.length > 20 ? [`...and ${problems.length - 20} more`] : []));

const stale = [...proposed.values()].filter((row) => row.current !== undefined && row.current !== byId.get(row.id).difficulty).length;
const next = records.map((record) => (proposed.has(record.id) ? { ...record, difficulty: proposed.get(record.id).proposed } : record));
const changed = next.filter((record, i) => record.difficulty !== records[i].difficulty).length;

const { sorted } = sortRecords(next, config);
if (sorted.some((record, i) => record !== next[i])) fail(["result is not in curated order. Run node scripts/sort-questions-v2.js first."]);

const counts = DIFFICULTIES.map((level) => `${level} ${next.filter((record) => record.difficulty === level).length}`).join(" / ");
console.log(`${dryRun ? "[dry-run] " : ""}${changed} of ${records.length} records change. Not in proposal (unchanged): ${records.length - proposed.size}. Result: ${counts}.`);
if (stale) console.warn(`Warning: ${stale} proposal rows have a "current" value that no longer matches the data.`);

if (!dryRun && changed > 0) {
  const backup = backupFile(SOURCE_FILE);
  fs.writeFileSync(SOURCE_FILE, `${JSON.stringify(next, null, 2)}\n`);
  fs.writeFileSync(MIRROR_FILE, mirrorTextFor(next));
  console.log(`Wrote ${path.relative(process.cwd(), SOURCE_FILE)} and mirror. Backup: ${path.relative(process.cwd(), backup)}`);
}
