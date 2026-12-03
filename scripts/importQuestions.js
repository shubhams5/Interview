#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const { backupFile } = require("./lib/backup");
const { validate } = require("./validate-questions-v2");

const CONFIG_FILE = path.resolve(__dirname, "..", "data", "sort-order.json");
// Expected right after an import: the mirror is stale and new rows sit at the end until sort runs.
const POST_IMPORT_CODES = ["mirror-mismatch", "out-of-order"];

const QUESTIONS_FILE = path.resolve(__dirname, "..", "data", "questions.v2.json");

function parseArgs(argv) {
  const args = {
    inputPath: "",
    topic: "Imported",
    category: "General",
    dryRun: false,
  };

  const positional = [];

  argv.forEach((token) => {
    if (token === "--dry-run") {
      args.dryRun = true;
      return;
    }

    if (token.startsWith("--topic=")) {
      args.topic = token.slice("--topic=".length).trim() || args.topic;
      return;
    }

    if (token.startsWith("--category=")) {
      args.category = token.slice("--category=".length).trim() || args.category;
      return;
    }

    positional.push(token);
  });

  args.inputPath = positional[0] ? path.resolve(process.cwd(), positional[0]) : "";
  return args;
}

function printUsage() {
  console.log("Usage:");
  console.log("  node importQuestions.js <input-file> [--topic=Topic_Name] [--category=Category_Name] [--dry-run]");
  console.log("");
  console.log("Examples:");
  console.log("  node importQuestions.js ./new-questions.txt --topic=JavaScript --category=Core JavaScript");
  console.log("  node importQuestions.js ./interview.pdf --topic=System_Design");
  console.log("  node importQuestions.js ./notes.docx --dry-run");
}

function normalizeLabel(value, fallback) {
  const normalized = String(value || "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalized || fallback;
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

function buildStableId(topic, category, question) {
  const topicSlug = slugify(topic) || "topic";
  const categorySlug = slugify(category) || "category";
  const questionKey = normalizeQuestionKey(question);
  return `${topicSlug}-${categorySlug}-${hashString(`${topic}|${category}|${questionKey}`)}`;
}

function looksLikeQuestion(line) {
  const text = normalizeWhitespace(line);
  if (!text) {
    return false;
  }

  if (text.length < 5) {
    return false;
  }

  if (text.endsWith("?")) {
    return true;
  }

  return /^(what|why|how|when|where|which|who|explain|difference|describe|can|should|is|are|do|does)\b/i.test(text);
}

function extractQuestion(line) {
  return normalizeWhitespace(line.replace(/^\s*(Q(?:uestion)?\s*[:.)-])\s*/i, "").replace(/^\s*\d+[.)-]\s*/, ""));
}

function extractAnswer(line) {
  return normalizeWhitespace(line.replace(/^\s*(A(?:nswer)?\s*[:.)-])\s*/i, "").replace(/^\s*[-*]\s*/, ""));
}

function parseQuestionAnswerPairs(rawText) {
  const lines = rawText.split(/\r?\n/);
  const pairs = [];

  let currentQuestion = "";
  let currentAnswer = "";

  function flushPair() {
    const question = normalizeWhitespace(currentQuestion);
    const answer = normalizeWhitespace(currentAnswer);
    if (question && answer) {
      pairs.push({ question, answer });
    }
    currentQuestion = "";
    currentAnswer = "";
  }

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = normalizeWhitespace(rawLine);

    if (!line) {
      if (currentQuestion && currentAnswer) {
        currentAnswer += "\n";
      }
      continue;
    }

    const isQuestionLine = /^\s*(Q(?:uestion)?\s*[:.)-])/i.test(rawLine) || looksLikeQuestion(line);
    const isAnswerLine = /^\s*(A(?:nswer)?\s*[:.)-])/i.test(rawLine);

    if (isQuestionLine) {
      if (currentQuestion && currentAnswer) {
        flushPair();
      }

      if (currentQuestion && !currentAnswer) {
        currentQuestion = extractQuestion(line);
      } else {
        currentQuestion = extractQuestion(line);
        currentAnswer = "";
      }
      continue;
    }

    if (isAnswerLine) {
      if (!currentQuestion) {
        continue;
      }

      const firstAnswerPart = extractAnswer(line);
      currentAnswer = firstAnswerPart;
      continue;
    }

    if (currentQuestion) {
      if (currentAnswer) {
        currentAnswer = `${currentAnswer} ${line}`;
      } else {
        currentAnswer = line;
      }
    }
  }

  flushPair();
  return pairs;
}

async function readTxt(filePath) {
  return fs.promises.readFile(filePath, "utf8");
}

async function readPdf(filePath) {
  let pdfParse;
  try {
    pdfParse = require("pdf-parse");
  } catch (error) {
    if (error && error.code === "MODULE_NOT_FOUND") {
      throw new Error("Missing dependency: pdf-parse. Install with: npm install pdf-parse");
    }
    throw error;
  }

  const buffer = await fs.promises.readFile(filePath);
  const parsed = await pdfParse(buffer);
  return parsed.text || "";
}

async function readDocx(filePath) {
  let mammoth;
  try {
    mammoth = require("mammoth");
  } catch (error) {
    if (error && error.code === "MODULE_NOT_FOUND") {
      throw new Error("Missing dependency: mammoth. Install with: npm install mammoth");
    }
    throw error;
  }

  const result = await mammoth.extractRawText({ path: filePath });
  return result.value || "";
}

async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".txt" || ext === ".md") {
    return readTxt(filePath);
  }

  if (ext === ".pdf") {
    return readPdf(filePath);
  }

  if (ext === ".docx") {
    return readDocx(filePath);
  }

  throw new Error(`Unsupported input format: ${ext || "(no extension)"}. Use .txt, .md, .pdf, or .docx`);
}

function validateQuestionsV2Structure(data) {
  if (!Array.isArray(data)) {
    throw new Error("questions.v2.json must be an array.");
  }

  const seenIds = new Set();

  data.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`Invalid entry at [${index}]. Expected object.`);
    }

    const requiredStringFields = ["id", "topic", "category", "question", "answer", "difficulty", "code", "source", "createdAt", "updatedAt"];
    requiredStringFields.forEach((field) => {
      if (typeof entry[field] !== "string") {
        throw new Error(`Invalid field '${field}' at [${index}]. Expected string.`);
      }
    });

    if (!Array.isArray(entry.tags) || !Array.isArray(entry.companies) || !Array.isArray(entry.references)) {
      throw new Error(`Invalid array fields at [${index}] for tags/companies/references.`);
    }

    if (entry.followUpQuestions !== undefined) {
      if (!Array.isArray(entry.followUpQuestions)) {
        throw new Error(`Invalid field 'followUpQuestions' at [${index}]. Expected array.`);
      }

      entry.followUpQuestions.forEach((followUp, followIndex) => {
        if (!followUp || typeof followUp !== "object" || Array.isArray(followUp)) {
          throw new Error(`Invalid followUpQuestions[${followIndex}] at [${index}]. Expected object.`);
        }

        if (typeof followUp.question !== "string" || typeof followUp.answer !== "string") {
          throw new Error(`Invalid followUpQuestions[${followIndex}] at [${index}]. Expected string question and answer.`);
        }
      });
    }

    if (seenIds.has(entry.id)) {
      throw new Error(`Duplicate id found in questions.v2.json: ${entry.id}`);
    }

    seenIds.add(entry.id);
  });
}

function buildDuplicateSet(data) {
  const seen = new Set();

  data.forEach((entry) => {
    seen.add(normalizeQuestionKey(entry.question));
  });

  return seen;
}

function mergeIntoQuestions(existingData, topic, category, importedPairs) {
  const topicKey = normalizeLabel(topic, "Imported");
  const categoryKey = normalizeLabel(category, "General");

  const nextData = [...existingData];

  const existingQuestionKeys = buildDuplicateSet(nextData);
  const seenInBatch = new Set();

  let duplicatesRemoved = 0;
  let importedCount = 0;

  importedPairs.forEach(({ question, answer }) => {
    const normalizedKey = normalizeQuestionKey(question);

    if (!normalizedKey) {
      return;
    }

    if (seenInBatch.has(normalizedKey) || existingQuestionKeys.has(normalizedKey)) {
      duplicatesRemoved += 1;
      return;
    }

    seenInBatch.add(normalizedKey);
    existingQuestionKeys.add(normalizedKey);

    nextData.push({
      id: buildStableId(topicKey, categoryKey, question),
      topic: topicKey,
      category: categoryKey,
      question: normalizeWhitespace(question),
      answer: normalizeWhitespace(answer),
      difficulty: "Medium",
      tags: [],
      companies: [],
      code: "",
      followUpQuestions: [],
      references: [],
      source: "",
      createdAt: "",
      updatedAt: "",
    });

    importedCount += 1;
  });

  return {
    mergedData: nextData,
    importedCount,
    duplicatesRemoved,
    topicKey,
    categoryKey,
  };
}

async function loadExistingQuestionsJson() {
  if (!fs.existsSync(QUESTIONS_FILE)) {
    throw new Error(`questions.v2.json not found at ${QUESTIONS_FILE}`);
  }

  const raw = await fs.promises.readFile(QUESTIONS_FILE, "utf8");
  const parsed = JSON.parse(raw);
  validateQuestionsV2Structure(parsed);
  return parsed;
}

function assertImportValid(data) {
  const config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  const result = validate({ rawText: JSON.stringify(data), mirrorText: null, config });
  const blocking = result.errors.filter((error) => !POST_IMPORT_CODES.includes(error.code));
  if (blocking.length) {
    const details = blocking.map((error) => `  - ${error.message}`).join("\n");
    throw new Error(`Validation failed; nothing written:\n${details}\nAdd the topic/category to data/sort-order.json or pick a listed --topic/--category.`);
  }
}

async function saveQuestionsJson(data) {
  validateQuestionsV2Structure(data);

  const serialized = `${JSON.stringify(data, null, 2)}\n`;
  JSON.parse(serialized);

  const backupPath = backupFile(QUESTIONS_FILE);

  const tmpPath = `${QUESTIONS_FILE}.tmp`;
  await fs.promises.writeFile(tmpPath, serialized, "utf8");
  await fs.promises.rename(tmpPath, QUESTIONS_FILE);
  return backupPath;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.inputPath) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (!fs.existsSync(args.inputPath)) {
    console.error(`Input file not found: ${args.inputPath}`);
    process.exitCode = 1;
    return;
  }

  try {
    const text = await extractTextFromFile(args.inputPath);
    const extractedPairs = parseQuestionAnswerPairs(text);

    if (!extractedPairs.length) {
      throw new Error("No question-answer pairs could be extracted from the input document.");
    }

    const existing = await loadExistingQuestionsJson();
    const result = mergeIntoQuestions(existing, args.topic, args.category, extractedPairs);
    assertImportValid(result.mergedData);

    let backupPath = null;
    if (!args.dryRun) {
      backupPath = await saveQuestionsJson(result.mergedData);
    }

    console.log("Import Summary");
    console.log(`Input File: ${args.inputPath}`);
    console.log(`Topic: ${result.topicKey}`);
    console.log(`Category: ${result.categoryKey}`);
    console.log(`Extracted QA Pairs: ${extractedPairs.length}`);
    console.log(`Imported: ${result.importedCount}`);
    console.log(`Duplicates Removed: ${result.duplicatesRemoved}`);
    console.log(`Mode: ${args.dryRun ? "dry-run (no file written)" : "write"}`);
    if (backupPath) {
      console.log(`Backup: ${path.relative(process.cwd(), backupPath)}`);
      console.log("Next: run node scripts/sort-questions-v2.js to place the new questions in curated order.");
    }
  } catch (error) {
    console.error(`Import failed: ${error.message}`);
    process.exitCode = 1;
  }
}

run();
