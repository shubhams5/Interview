/**
 * Topic normalization self-check.
 * Run: npx tsx src/features/kb/topicNormalize.check.ts
 */
import { canonicalizeTopic, topicsEquivalent } from "./topicNormalize";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const cases: Array<[string, string]> = [
  ["Javascript", "JavaScript"],
  ["javascript", "JavaScript"],
  ["JAVASCRIPT", "JavaScript"],
  ["Java Script", "JavaScript"],
  ["nodejs", "Node.js"],
  ["NodeJS", "Node.js"],
  ["node.js", "Node.js"],
  ["reactjs", "React"],
  ["ReactJS", "React"],
];

for (const [raw, want] of cases) {
  const got = canonicalizeTopic(raw);
  assert(got.label === want, `${raw} → label ${got.label} want ${want}`);
}

assert(topicsEquivalent("Javascript", "javascript"), "js case merge");
assert(topicsEquivalent("NodeJS", "node.js"), "node alias merge");
assert(!topicsEquivalent("Java", "JavaScript"), "java ≠ javascript");

// Unknown topic: deterministic title-case, stable key
const u1 = canonicalizeTopic("  foo   bar  ");
const u2 = canonicalizeTopic("Foo Bar");
assert(u1.key === u2.key, "unknown topic key stable");
assert(u1.label === "Foo Bar", `unknown label got ${u1.label}`);

console.log("topicNormalize.check: ok");
