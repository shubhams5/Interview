import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

// Copy only what the scripts touch into a temp project, so the real data is never written.
function sandbox(existingV2) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guard-"));
  fs.mkdirSync(path.join(dir, "scripts", "lib"), { recursive: true });
  fs.mkdirSync(path.join(dir, "data"), { recursive: true });
  for (const f of ["migrate-questions-v2.js", "importQuestions.js"]) fs.copyFileSync(path.join(ROOT, "scripts", f), path.join(dir, "scripts", f));
  fs.copyFileSync(path.join(ROOT, "scripts", "validate-questions-v2.js"), path.join(dir, "scripts", "validate-questions-v2.js"));
  for (const f of ["backup.js", "curated-order.js"]) fs.copyFileSync(path.join(ROOT, "scripts", "lib", f), path.join(dir, "scripts", "lib", f));
  fs.copyFileSync(path.join(ROOT, "data", "questions.json"), path.join(dir, "data", "questions.json"));
  fs.writeFileSync(path.join(dir, "data", "sort-order.json"), JSON.stringify({ topicOrder: ["T"], categoryOrder: { T: ["C"] }, questionOrder: [] }));
  if (existingV2 !== undefined) fs.writeFileSync(path.join(dir, "data", "questions.v2.json"), existingV2);
  return dir;
}

const record = (i) => ({ id: `r${i}`, topic: "T", category: "C", question: `Q${i}`, answer: "A", difficulty: "Medium", tags: [], companies: [], code: "", references: [], source: "", createdAt: "", updatedAt: "" });
const run = (dir, script, args = []) => spawnSync(process.execPath, [path.join(dir, "scripts", script), ...args], { cwd: dir, encoding: "utf8" });
const backups = (dir) => (fs.existsSync(path.join(dir, "data", "backup")) ? fs.readdirSync(path.join(dir, "data", "backup")) : []);
const v2Count = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8")).length;

test("migrate refuses to shrink a bigger v2 file, and touches nothing", () => {
  const dir = sandbox(JSON.stringify(Array.from({ length: 378 }, (_, i) => record(i))));
  const before = fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8");
  const res = run(dir, "migrate-questions-v2.js");
  assert.equal(res.status, 1);
  assert.match(res.stderr, /Refusing to overwrite.*378 records/);
  assert.equal(fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8"), before);
  assert.deepEqual(backups(dir), []);
});

test("migrate refuses when the existing v2 file is not readable JSON", () => {
  const dir = sandbox("{broken");
  assert.equal(run(dir, "migrate-questions-v2.js").status, 1);
  assert.equal(fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8"), "{broken");
});

test("migrate with --force backs up the old file first, then overwrites", () => {
  const dir = sandbox(JSON.stringify(Array.from({ length: 378 }, (_, i) => record(i))));
  const res = run(dir, "migrate-questions-v2.js", ["--force"]);
  assert.equal(res.status, 0, res.stderr);
  const [backup] = backups(dir);
  assert.match(backup, /^questions\.v2\.[\dT-]+Z\.json$/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "data", "backup", backup), "utf8")).length, 378);
  assert.ok(v2Count(dir) < 378);
});

test("migrate with no existing v2 writes without a backup", () => {
  const dir = sandbox();
  assert.equal(run(dir, "migrate-questions-v2.js").status, 0);
  assert.deepEqual(backups(dir), []);
  assert.ok(v2Count(dir) > 0);
});

test("migrate over a smaller v2 file is allowed, but still backed up", () => {
  const dir = sandbox(JSON.stringify([record(1)]));
  assert.equal(run(dir, "migrate-questions-v2.js").status, 0);
  assert.equal(backups(dir).length, 1);
});

test("import --dry-run writes nothing and makes no backup", () => {
  const dir = sandbox(JSON.stringify([record(1)]));
  fs.writeFileSync(path.join(dir, "in.txt"), "What is a closure?\nA function with its scope.\n");
  const res = run(dir, "importQuestions.js", ["in.txt", "--topic=T", "--category=C", "--dry-run"]);
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(backups(dir), []);
});

test("import refuses an unlisted topic: nothing written, no backup", () => {
  const dir = sandbox(JSON.stringify([record(1)]));
  const before = fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8");
  fs.writeFileSync(path.join(dir, "in.txt"), "What is a closure?\nA function with its scope.\n");
  const res = run(dir, "importQuestions.js", ["in.txt", "--topic=Nope", "--category=C"]);
  assert.equal(res.status, 1);
  assert.match(res.stderr, /Validation failed[\s\S]*Nope/);
  assert.equal(fs.readFileSync(path.join(dir, "data", "questions.v2.json"), "utf8"), before);
  assert.deepEqual(backups(dir), []);
});

test("import backs up the old file before writing", () => {
  const dir = sandbox(JSON.stringify([record(1)]));
  fs.writeFileSync(path.join(dir, "in.txt"), "What is a closure?\nA function with its scope.\n");
  const res = run(dir, "importQuestions.js", ["in.txt", "--topic=T", "--category=C"]);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /sort-questions-v2\.js/);
  assert.equal(backups(dir).length, 1);
  assert.equal(v2Count(dir), 2);
});
