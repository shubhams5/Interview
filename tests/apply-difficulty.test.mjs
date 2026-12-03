import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

const record = (id, difficulty = "Medium") => ({ id, topic: "T", category: "C", question: `Q ${id}`, answer: "A fine long enough answer.", difficulty, tags: [], companies: [], code: "", references: [], source: "", createdAt: "", updatedAt: "" });
const mirror = (records) => `window.QUESTIONS_V2_DATA = ${JSON.stringify(records, null, 2)};\n`;

// Temp project with only what the script touches. Real data is never written.
function sandbox(proposal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apply-diff-"));
  fs.mkdirSync(path.join(dir, "scripts", "lib"), { recursive: true });
  fs.mkdirSync(path.join(dir, "data"), { recursive: true });
  for (const f of ["apply-difficulty.js", "validate-questions-v2.js"]) fs.copyFileSync(path.join(ROOT, "scripts", f), path.join(dir, "scripts", f));
  for (const f of ["backup.js", "curated-order.js"]) fs.copyFileSync(path.join(ROOT, "scripts", "lib", f), path.join(dir, "scripts", "lib", f));
  const records = [record("a"), record("b"), record("c", "Hard")];
  fs.writeFileSync(path.join(dir, "data", "questions.v2.json"), `${JSON.stringify(records, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, "data", "questions-v2-data.js"), mirror(records));
  fs.writeFileSync(path.join(dir, "data", "sort-order.json"), JSON.stringify({ topicOrder: ["T"], categoryOrder: { T: ["C"] }, questionOrder: [] }));
  fs.writeFileSync(path.join(dir, "data", "difficulty-proposal.json"), JSON.stringify(proposal));
  return dir;
}

const run = (dir, args = []) => spawnSync(process.execPath, [path.join(dir, "scripts", "apply-difficulty.js"), ...args], { cwd: dir, encoding: "utf8" });
const read = (dir, file) => fs.readFileSync(path.join(dir, "data", file), "utf8");
const loaded = (dir) => JSON.parse(read(dir, "questions.v2.json"));

test("applies by id, leaves other fields and unlisted records alone, re-syncs mirror, backs up", () => {
  const dir = sandbox([
    { id: "a", current: "Medium", proposed: "Easy" },
    { id: "c", current: "Hard", proposed: "Hard" },
  ]);
  const res = run(dir);
  assert.equal(res.status, 0, res.stderr);
  const after = loaded(dir);
  assert.deepEqual(after.map((r) => r.difficulty), ["Easy", "Medium", "Hard"]);
  assert.deepEqual(after.map((r) => r.id), ["a", "b", "c"]);
  assert.equal(read(dir, "questions-v2-data.js"), mirror(after));
  assert.equal(fs.readdirSync(path.join(dir, "data", "backup")).length, 1);
});

test("--dry-run reports but writes nothing", () => {
  const dir = sandbox([{ id: "a", current: "Medium", proposed: "Hard" }]);
  const before = read(dir, "questions.v2.json");
  const res = run(dir, ["--dry-run"]);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /\[dry-run\] 1 of 3 records change/);
  assert.equal(read(dir, "questions.v2.json"), before);
  assert.equal(fs.existsSync(path.join(dir, "data", "backup")), false);
});

test("refuses unknown id, bad value, duplicate id: exit 1, nothing written", () => {
  for (const [proposal, pattern] of [
    [[{ id: "a", proposed: "Easy" }, { id: "nope", proposed: "Easy" }], /unknown id "nope"/],
    [[{ id: "a", proposed: "Trivial" }], /must be one of Easy, Medium, Hard/],
    [[{ id: "a", proposed: "Easy" }, { id: "a", proposed: "Hard" }], /duplicate id "a"/],
  ]) {
    const dir = sandbox(proposal);
    const before = read(dir, "questions.v2.json");
    const res = run(dir);
    assert.equal(res.status, 1);
    assert.match(res.stderr, pattern);
    assert.equal(read(dir, "questions.v2.json"), before);
    assert.equal(fs.existsSync(path.join(dir, "data", "backup")), false);
  }
});

test("warns when proposal.current no longer matches the data", () => {
  const dir = sandbox([{ id: "a", current: "Hard", proposed: "Easy" }]);
  const res = run(dir);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stderr, /1 proposal rows have a "current" value that no longer matches/);
});
