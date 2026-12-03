const fs = require("node:fs");
const path = require("node:path");
const { backupFile, countRecords } = require("./lib/backup");

const FORCE = process.argv.includes("--force");
const INPUT_FILE = path.resolve(__dirname, "..", "data", "questions.json");
const OUTPUT_FILE = path.resolve(__dirname, "..", "data", "questions.v2.json");
const OUTPUT_DATA_FILE = path.resolve(__dirname, "..", "data", "questions-v2-data.js");

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function formatLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeWhitespace(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeQuestionKey(value) {
  return normalizeWhitespace(value).toLowerCase();
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

function hashString(value) {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }

  return (hash >>> 0).toString(36);
}

function toQuestionAnswer(item) {
  if (typeof item === "string") {
    const question = normalizeWhitespace(item) || "Untitled question";
    return {
      question,
      answer: "No answer provided.",
    };
  }

  if (item && typeof item === "object") {
    const question = normalizeWhitespace(item.question) || "Untitled question";
    const answer = normalizeWhitespace(item.answer) || "No answer provided.";
    return { question, answer };
  }

  return {
    question: "Untitled question",
    answer: "No answer provided.",
  };
}

function buildStableId(topic, category, normalizedQuestion) {
  const topicSlug = slugify(topic) || "topic";
  const categorySlug = slugify(category) || "category";
  const suffix = hashString(`${topic}|${category}|${normalizedQuestion}`);
  return `${topicSlug}-${categorySlug}-${suffix}`;
}

function validateV2Records(records) {
  if (!Array.isArray(records)) {
    throw new Error("questions.v2.json must be an array.");
  }

  const seenIds = new Set();

  records.forEach((record, index) => {
    const requiredStringFields = ["id", "topic", "category", "question", "answer", "difficulty", "code", "source", "createdAt", "updatedAt"];

    requiredStringFields.forEach((field) => {
      if (typeof record[field] !== "string") {
        throw new Error(`Invalid type at item ${index} for field ${field}. Expected string.`);
      }
    });

    if (!Array.isArray(record.tags)) {
      throw new Error(`Invalid type at item ${index} for field tags. Expected array.`);
    }

    if (!Array.isArray(record.companies)) {
      throw new Error(`Invalid type at item ${index} for field companies. Expected array.`);
    }

    if (!Array.isArray(record.references)) {
      throw new Error(`Invalid type at item ${index} for field references. Expected array.`);
    }

    if (seenIds.has(record.id)) {
      throw new Error(`Duplicate id found: ${record.id}`);
    }

    seenIds.add(record.id);
  });
}

function migrateToV2(inputData) {
  if (!inputData || typeof inputData !== "object" || Array.isArray(inputData)) {
    throw new Error("Input JSON must be a topic-category nested object.");
  }

  const records = [];
  const seenQuestionKeys = new Set();
  let topicCount = 0;
  let categoryCount = 0;
  let totalQuestions = 0;
  let duplicatesRemoved = 0;

  Object.entries(inputData).forEach(([rawTopic, categoryMap]) => {
    if (!categoryMap || typeof categoryMap !== "object" || Array.isArray(categoryMap)) {
      return;
    }

    topicCount += 1;
    const topic = formatLabel(rawTopic);

    Object.entries(categoryMap).forEach(([rawCategory, items]) => {
      if (!Array.isArray(items)) {
        return;
      }

      categoryCount += 1;
      const category = formatLabel(rawCategory);

      items.forEach((item) => {
        totalQuestions += 1;

        const qa = toQuestionAnswer(item);
        const normalizedQuestion = normalizeQuestionKey(qa.question);

        if (seenQuestionKeys.has(normalizedQuestion)) {
          duplicatesRemoved += 1;
          return;
        }

        seenQuestionKeys.add(normalizedQuestion);

        records.push({
          id: buildStableId(topic, category, normalizedQuestion),
          topic,
          category,
          question: qa.question,
          answer: qa.answer,
          difficulty: "Medium",
          tags: [],
          companies: [],
          code: "",
          references: [],
          source: "",
          createdAt: "",
          updatedAt: "",
        });
      });
    });
  });

  return {
    records,
    summary: {
      topicCount,
      categoryCount,
      totalQuestions,
      duplicatesRemoved,
      savedQuestions: records.length,
    },
  };
}

function writeOutputFiles(records) {
  fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  fs.writeFileSync(OUTPUT_DATA_FILE, `window.QUESTIONS_V2_DATA = ${JSON.stringify(records, null, 2)};\n`, "utf8");
}

function printSummary(summary) {
  console.log("Migration Summary");
  console.log(`Total Topics: ${summary.topicCount}`);
  console.log(`Total Categories: ${summary.categoryCount}`);
  console.log(`Total Questions: ${summary.totalQuestions}`);
  console.log(`Duplicate Questions Removed: ${summary.duplicatesRemoved}`);
  console.log(`Saved Questions: ${summary.savedQuestions}`);
}

function run() {
  try {
    const inputData = readJsonFile(INPUT_FILE);
    const { records, summary } = migrateToV2(inputData);
    validateV2Records(records);

    // Migrate rebuilds from the legacy questions.json, so it must never shrink the live file.
    const existingCount = countRecords(OUTPUT_FILE);
    if (!FORCE && (existingCount === null || existingCount > records.length)) {
      const reason =
        existingCount === null
          ? "it exists but is not a readable JSON array"
          : `it has ${existingCount} records and migrate would write ${records.length} (${existingCount - records.length} would be lost)`;
      console.error(`Refusing to overwrite data/questions.v2.json: ${reason}.`);
      console.error("The legacy questions.json is the source here. To keep your data, use importQuestions.js to add questions.");
      console.error("To overwrite anyway, re-run with --force. A backup is written to data/backup/ first.");
      process.exitCode = 1;
      return;
    }

    const backupPath = backupFile(OUTPUT_FILE);
    if (backupPath) {
      console.log(`Backed up existing questions.v2.json to ${path.relative(process.cwd(), backupPath)}`);
    }

    writeOutputFiles(records);
    printSummary(summary);
    console.log("Next: run node scripts/sort-questions-v2.js to restore the curated order.");
  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  }
}

run();
