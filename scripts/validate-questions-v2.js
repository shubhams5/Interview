#!/usr/bin/env node
/**
 * Validates data/questions.v2.json, its browser mirror, and data/sort-order.json.
 *
 *   node scripts/validate-questions-v2.js          # text summary
 *   node scripts/validate-questions-v2.js --json   # machine-readable output
 *
 * Exit 0 when there are no errors. Warnings never fail the run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { sortRecords, normalizeKey } = require("./lib/curated-order");

const DATA_DIR = path.resolve(__dirname, "..", "data");
const SOURCE_FILE = path.join(DATA_DIR, "questions.v2.json");
const MIRROR_FILE = path.join(DATA_DIR, "questions-v2-data.js");
const CONFIG_FILE = path.join(DATA_DIR, "sort-order.json");
const ALIASES_FILE = path.join(DATA_DIR, "id-aliases.json");

const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const NON_EMPTY_TEXT = ["id", "topic", "category", "question"];
const TEXT = ["answer", "difficulty", "code", "source", "createdAt", "updatedAt"];
const ARRAYS = ["tags", "companies", "references"];
// ponytail: heuristic thresholds. Tune after reviewing real warnings.
const MIN_ANSWER_CHARS = 20;
const NEAR_DUPLICATE_JACCARD = 0.8;
// ponytail: near-duplicate check is an O(n^2) pair scan. Fine for ~400 records; bucket by token past ~5k.

// Same bytes as scripts/sync-questions-v2-data.js writes.
function mirrorTextFor(records) {
  return `window.QUESTIONS_V2_DATA = ${JSON.stringify(records, null, 2)};\n`;
}

function normalizeQuestionText(value) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isNearDuplicate(a, b) {
  if (!a.text || !b.text) return false;
  if (a.text.includes(b.text) || b.text.includes(a.text)) return true;

  const union = new Set([...a.tokens, ...b.tokens]);
  const shared = [...a.tokens].filter((token) => b.tokens.has(token)).length;
  return shared / union.size >= NEAR_DUPLICATE_JACCARD;
}

function isFollowUpValid(entry) {
  return entry && typeof entry === "object" && !Array.isArray(entry) && typeof entry.question === "string" && typeof entry.answer === "string";
}

function validate({ rawText, mirrorText, config, configError, aliases }) {
  const errors = [];
  const warnings = [];
  const add = (list, severity) => (code, message, ids = []) => list.push({ severity, code, message, ids });
  const err = add(errors, "error");
  const warn = add(warnings, "warning");
  const result = (recordCount = 0) => ({ ok: errors.length === 0, recordCount, errors, warnings });

  if (rawText == null) {
    err("missing-file", "data/questions.v2.json was not found.");
    return result();
  }

  let records;
  try {
    records = JSON.parse(rawText);
  } catch (error) {
    err("invalid-json", `questions.v2.json is not valid JSON: ${error.message}`);
    return result();
  }

  if (!Array.isArray(records)) {
    err("not-array", "questions.v2.json must be an array.");
    return result();
  }

  const idCounts = new Map();
  const validRecords = [];
  let allObjects = true;

  records.forEach((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      allObjects = false;
      err("invalid-record", `Record [${index}] is not an object.`);
      return;
    }

    const label = `Record [${index}] (${record.id ?? "no id"})`;
    validRecords.push(record);

    NON_EMPTY_TEXT.forEach((field) => {
      if (typeof record[field] !== "string" || !record[field].trim()) {
        err("invalid-field", `${label}: '${field}' must be a non-empty string.`);
      }
    });
    TEXT.forEach((field) => {
      if (typeof record[field] !== "string") {
        err("invalid-field", `${label}: '${field}' must be a string.`);
      }
    });
    ARRAYS.forEach((field) => {
      if (!Array.isArray(record[field])) {
        err("invalid-field", `${label}: '${field}' must be an array.`);
      }
    });

    if (!DIFFICULTIES.includes(record.difficulty)) {
      err("invalid-difficulty", `${label}: difficulty "${record.difficulty}" must be one of ${DIFFICULTIES.join(", ")}.`);
    }

    if (record.followUpQuestions !== undefined && (!Array.isArray(record.followUpQuestions) || !record.followUpQuestions.every(isFollowUpValid))) {
      err("invalid-field", `${label}: 'followUpQuestions' must be an array of {question, answer} strings.`);
    }

    if (typeof record.id === "string") {
      idCounts.set(record.id, (idCounts.get(record.id) || 0) + 1);
    }

    if (typeof record.answer === "string" && record.answer.trim().length < MIN_ANSWER_CHARS) {
      warn("short-answer", `${label}: answer is under ${MIN_ANSWER_CHARS} characters.`, [record.id]);
    }

    if (Array.isArray(record.tags) && record.tags.length === 0) {
      warn("empty-tags", `${label}: tags is empty.`, [record.id]);
    }
  });

  [...idCounts].filter(([, count]) => count > 1).forEach(([id, count]) => err("duplicate-id", `id "${id}" is used by ${count} records.`, [id]));

  // data/id-aliases.json: merged-away id -> surviving id. Target must exist, source must be gone. Skipped when undefined.
  if (aliases !== undefined) {
    const liveIds = new Set(validRecords.map((record) => record.id));
    if (!aliases || typeof aliases !== "object" || Array.isArray(aliases)) {
      err("invalid-alias", "data/id-aliases.json must be an object of { oldId: survivingId }.");
    } else {
      Object.entries(aliases).forEach(([from, to]) => {
        if (typeof to !== "string" || !liveIds.has(to)) err("invalid-alias", `Alias "${from}" -> "${to}": target id is not in the data.`, [from]);
        if (liveIds.has(from)) err("invalid-alias", `Alias "${from}" is still a live record id. Remove the alias or the record.`, [from]);
      });
    }
  }

  const normalized = validRecords
    .filter((record) => typeof record.question === "string")
    .map((record) => {
      const text = normalizeQuestionText(record.question);
      return { record, text, tokens: new Set(text.split(" ").filter(Boolean)) };
    });
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      if (isNearDuplicate(normalized[i], normalized[j])) {
        const [a, b] = [normalized[i].record, normalized[j].record];
        warn("near-duplicate", `"${a.question}" and "${b.question}" look alike.`, [a.id, b.id].filter(Boolean));
      }
    }
  }

  if (mirrorText == null) {
    err("mirror-mismatch", "questions-v2-data.js is missing. Run node scripts/sync-questions-v2-data.js.");
  } else if (mirrorText !== mirrorTextFor(records)) {
    err("mirror-mismatch", "questions-v2-data.js differs from questions.v2.json. Run node scripts/sync-questions-v2-data.js.");
  }

  if (!config) {
    err("invalid-config", configError || "data/sort-order.json is missing or invalid.");
    return result(records.length);
  }

  const topicSet = new Set((config.topicOrder || []).map(normalizeKey));
  const categorySets = new Map(Object.entries(config.categoryOrder || {}).map(([topic, list]) => [normalizeKey(topic), new Set(list.map(normalizeKey))]));
  const reportedTopics = new Set();
  const reportedCategories = new Set();

  validRecords.forEach((record) => {
    const topicKey = normalizeKey(record.topic);
    if (!topicSet.has(topicKey) && !reportedTopics.has(topicKey)) {
      reportedTopics.add(topicKey);
      err("unlisted-topic", `Topic "${record.topic}" is not in topicOrder (data/sort-order.json).`);
    }

    const categoryKey = `${topicKey}||${normalizeKey(record.category)}`;
    if (!categorySets.get(topicKey)?.has(normalizeKey(record.category)) && !reportedCategories.has(categoryKey)) {
      reportedCategories.add(categoryKey);
      err("unlisted-category", `Category "${record.category}" under "${record.topic}" is not in categoryOrder (data/sort-order.json).`);
    }
  });

  (config.questionOrder || []).forEach((entry) => {
    const inGroup = new Set(
      validRecords
        .filter((r) => normalizeKey(r.topic) === normalizeKey(entry.topic) && normalizeKey(r.category) === normalizeKey(entry.category))
        .map((r) => normalizeKey(r.question)),
    );
    (entry.questions || []).forEach((question) => {
      if (!inGroup.has(normalizeKey(question))) {
        warn("config-missing-question", `"${question}" is listed under ${entry.topic} / ${entry.category} in sort-order.json but not in the data.`);
      }
    });
  });

  if (allObjects) {
    const { sorted } = sortRecords(records, config);
    if (sorted.some((record, i) => record !== records[i])) {
      err("out-of-order", "questions.v2.json is not in curated order. Run node scripts/sort-questions-v2.js.");
    }
  }

  return result(records.length);
}

function printText(result) {
  console.log(`Validated ${result.recordCount} records.`);
  [
    ["Errors", result.errors],
    ["Warnings", result.warnings],
  ].forEach(([title, list]) => {
    if (!list.length) return;
    console.log(`\n${title} (${list.length}):`);
    const byCode = new Map();
    list.forEach((finding) => byCode.set(finding.code, [...(byCode.get(finding.code) || []), finding]));
    byCode.forEach((items, code) => {
      console.log(`  [${code}] x${items.length}`);
      items.slice(0, 5).forEach((item) => console.log(`    - ${item.message}`));
      if (items.length > 5) console.log(`    ...and ${items.length - 5} more`);
    });
  });
  console.log(result.ok ? `\nResult: OK (${result.warnings.length} warnings)` : `\nResult: FAILED (${result.errors.length} errors, ${result.warnings.length} warnings)`);
}

function main() {
  const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);

  const aliasesText = readText(ALIASES_FILE);
  const parseJsonOrNull = (text) => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };

  let config = null;
  let configError = "";
  try {
    config = JSON.parse(readText(CONFIG_FILE) ?? "null");
    if (!config || typeof config !== "object") configError = "data/sort-order.json must be an object.";
  } catch (error) {
    configError = `data/sort-order.json is not valid JSON: ${error.message}`;
  }

  const result = validate({
    rawText: readText(SOURCE_FILE),
    mirrorText: readText(MIRROR_FILE),
    config: configError ? null : config,
    configError,
    aliases: aliasesText == null ? undefined : parseJsonOrNull(aliasesText),
  });

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    printText(result);
  }
  process.exitCode = result.ok ? 0 : 1;
}

if (require.main === module) {
  main();
}

module.exports = { validate, mirrorTextFor, DIFFICULTIES };
