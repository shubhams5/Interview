#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");

const SOURCE_FILE = path.resolve(__dirname, "..", "data", "questions.v2.json");
const MIRROR_FILE = path.resolve(__dirname, "..", "data", "questions-v2-data.js");

function validateArray(data) {
  if (!Array.isArray(data)) {
    throw new Error("questions.v2.json must be an array.");
  }
}

function run() {
  try {
    const raw = fs.readFileSync(SOURCE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    validateArray(parsed);

    const output = `window.QUESTIONS_V2_DATA = ${JSON.stringify(parsed, null, 2)};\n`;
    fs.writeFileSync(MIRROR_FILE, output, "utf8");

    console.log(`Synced ${path.basename(MIRROR_FILE)} from ${path.basename(SOURCE_FILE)} with ${parsed.length} records.`);
  } catch (error) {
    console.error(`Sync failed: ${error.message}`);
    process.exitCode = 1;
  }
}

run();
