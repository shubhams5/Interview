#!/usr/bin/env node
/**
 * Sorts data/questions.v2.json into a stable, curated order and re-syncs
 * data/questions-v2-data.js (the browser mirror).
 *
 * Order = topic -> category -> question, as defined in data/sort-order.json.
 *   - Anything NOT listed in the config keeps its original relative order and is
 *     placed after the listed items at that level (so new imports never vanish).
 *   - No record is modified, added, or removed; ids stay the same (favorites are safe).
 *
 * Usage:
 *   node scripts/sort-questions-v2.js            # sort + write both files
 *   node scripts/sort-questions-v2.js --dry-run  # report only, write nothing
 *   node scripts/sort-questions-v2.js --check    # exit 1 if file is not already sorted
 *
 * Run it after migrate-questions-v2.js / importQuestions.js.
 */

const fs = require("node:fs");
const path = require("node:path");
const { sortRecords } = require("./lib/curated-order");

const DATA_DIR = path.resolve(__dirname, "..", "data");
const SOURCE_FILE = path.join(DATA_DIR, "questions.v2.json");
const MIRROR_FILE = path.join(DATA_DIR, "questions-v2-data.js");
const CONFIG_FILE = path.join(DATA_DIR, "sort-order.json");

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const CHECK = args.has("--check");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function verifyIntegrity(before, after) {
  if (before.length !== after.length) {
    throw new Error(`Record count changed: ${before.length} -> ${after.length}`);
  }
  const beforeIds = before.map((r) => r.id).sort();
  const afterIds = after.map((r) => r.id).sort();
  if (beforeIds.some((id, i) => id !== afterIds[i])) {
    throw new Error("Record ids changed during sort.");
  }
  if (new Set(afterIds).size !== afterIds.length) {
    throw new Error("Duplicate ids detected.");
  }
}

function run() {
  try {
    const records = readJson(SOURCE_FILE);
    if (!Array.isArray(records)) throw new Error("questions.v2.json must be an array.");
    const config = readJson(CONFIG_FILE);

    const { sorted, unlisted } = sortRecords(records, config);
    verifyIntegrity(records, sorted);

    const changed = sorted.some((record, i) => record !== records[i]);

    console.log(`Records: ${records.length}`);
    console.log(changed ? "Order: needs sorting" : "Order: already sorted");
    if (unlisted.topics.size) console.log(`Topics not in config (placed last): ${[...unlisted.topics].join(", ")}`);
    if (unlisted.categories.size) console.log(`Categories not in config (placed last): ${[...unlisted.categories].join("; ")}`);
    if (unlisted.questions) console.log(`Questions not in config (kept after listed ones in their category): ${unlisted.questions}`);

    if (CHECK) {
      process.exitCode = changed ? 1 : 0;
      return;
    }
    if (DRY_RUN) return;

    fs.writeFileSync(SOURCE_FILE, `${JSON.stringify(sorted, null, 2)}\n`, "utf8");
    fs.writeFileSync(MIRROR_FILE, `window.QUESTIONS_V2_DATA = ${JSON.stringify(sorted, null, 2)};\n`, "utf8");
    console.log("Wrote questions.v2.json and questions-v2-data.js");
  } catch (error) {
    console.error(`Sort failed: ${error.message}`);
    process.exitCode = 1;
  }
}

run();
