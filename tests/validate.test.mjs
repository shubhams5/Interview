import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const { validate, mirrorTextFor } = require("../scripts/validate-questions-v2.js");

const CONFIG = { topicOrder: ["T"], categoryOrder: { T: ["C"] }, questionOrder: [] };
const ORDERED = { ...CONFIG, questionOrder: [{ topic: "T", category: "C", questions: ["What is alpha?", "What is beta?"] }] };

// Runs validate() on one fixture, with a matching mirror unless the test overrides it.
function check(name, overrides = {}) {
  const rawText = fs.readFileSync(path.join(ROOT, "tests/fixtures/validate", name), "utf8");
  let mirrorText;
  try {
    mirrorText = mirrorTextFor(JSON.parse(rawText));
  } catch {
    mirrorText = "";
  }
  return validate({ rawText, mirrorText, config: CONFIG, ...overrides });
}

const codes = (findings) => findings.map((f) => f.code);

test("valid fixture passes with no findings", () => {
  const result = check("valid.json");
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

const ERROR_FIXTURES = {
  "invalid-json": "invalid-json.txt",
  "not-array": "not-array.json",
  "invalid-record": "invalid-record.json",
  "invalid-field": "invalid-field.json",
  "invalid-difficulty": "invalid-difficulty.json",
  "duplicate-id": "duplicate-id.json",
  "unlisted-topic": "unlisted-topic.json",
  "unlisted-category": "unlisted-category.json",
};
for (const [code, file] of Object.entries(ERROR_FIXTURES)) {
  test(`error: ${code}`, () => {
    const result = check(file);
    assert.equal(result.ok, false);
    assert.ok(codes(result.errors).includes(code), `expected ${code}, got ${codes(result.errors)}`);
  });
}

test("error: out-of-order (file order differs from questionOrder)", () => {
  const result = check("out-of-order.json", { config: ORDERED });
  assert.equal(result.ok, false);
  assert.deepEqual(codes(result.errors), ["out-of-order"]);
});

test("error: mirror-mismatch when the mirror is stale or missing", () => {
  assert.deepEqual(codes(check("valid.json", { mirrorText: "window.QUESTIONS_V2_DATA = [];\n" }).errors), ["mirror-mismatch"]);
  assert.deepEqual(codes(check("valid.json", { mirrorText: null }).errors), ["mirror-mismatch"]);
});

test("error: invalid-config when sort-order.json is unusable", () => {
  const result = check("valid.json", { config: null, configError: "bad json" });
  assert.equal(result.ok, false);
  assert.equal(result.errors[0].code, "invalid-config");
  assert.equal(result.errors[0].message, "bad json");
});

test("error: missing-file when questions.v2.json is absent", () => {
  assert.deepEqual(codes(validate({ rawText: null, mirrorText: "", config: CONFIG }).errors), ["missing-file"]);
});

const WARNING_FIXTURES = {
  "near-duplicate": "near-duplicate.json",
  "short-answer": "short-answer.json",
  "empty-tags": "empty-tags.json",
};
for (const [code, file] of Object.entries(WARNING_FIXTURES)) {
  test(`warning: ${code} (never fails)`, () => {
    const result = check(file);
    assert.ok(codes(result.warnings).includes(code), `expected ${code}, got ${codes(result.warnings)}`);
    assert.equal(result.errors.length, 0, JSON.stringify(result.errors));
    assert.equal(result.ok, true);
  });
}

test("warning: config-missing-question (listed question no longer in data)", () => {
  const config = { ...CONFIG, questionOrder: [{ topic: "T", category: "C", questions: ["What is alpha?", "Ghost question?"] }] };
  const result = check("config-missing-question.json", { config });
  assert.equal(result.ok, true);
  assert.deepEqual(codes(result.warnings), ["config-missing-question"]);
});

test("real data passes the validator", () => {
  const run = spawnSync(process.execPath, [path.join(ROOT, "scripts", "validate-questions-v2.js"), "--json"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout);
  assert.equal(JSON.parse(run.stdout).ok, true);
});

test("id aliases: valid map passes, skipped when absent", () => {
  assert.equal(check("valid.json", { aliases: { "t-c-gone": "t-c-1" } }).ok, true);
  assert.equal(check("valid.json", { aliases: undefined }).ok, true);
});

test("error: invalid-alias (missing target, live source, wrong shape)", () => {
  for (const aliases of [{ "t-c-gone": "t-c-nope" }, { "t-c-2": "t-c-1" }, ["t-c-1"], null]) {
    const result = check("valid.json", { aliases });
    assert.equal(result.ok, false, JSON.stringify(aliases));
    assert.ok(codes(result.errors).every((code) => code === "invalid-alias"), JSON.stringify(result.errors));
  }
});
