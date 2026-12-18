/**
 * Phase 7 mapper self-check.
 * Run: npx tsx src/features/kb/kbApi.check.ts
 */
import { pythonRecordToKb } from "./kbApi";
import { difficultyMatches } from "./normalize";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const mapped = pythonRecordToKb({
  id: "x1",
  question: "What is X?",
  answer: "Y",
  topic: "JavaScript",
  topic_key: "javascript",
  aliases: ["JS"],
  tags: ["lang"],
  status: "active",
  origin: "imported",
  code: "const x = 1",
  source: { file: "a.md", imported_at: "2026-01-01T00:00:00Z" },
  sources: [],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
});

assert(mapped.id === "x1", "id");
assert(mapped.topicKey === "javascript", "topicKey");
assert(mapped.codeExamples?.[0]?.code === "const x = 1", "codeExamples");
assert(mapped.source?.importedAt === "2026-01-01T00:00:00Z", "importedAt");
assert(mapped.version === 3, "version");
assert(difficultyMatches("Medium", "intermediate"), "Medium matches intermediate");
assert(difficultyMatches("intermediate", "Medium"), "intermediate matches Medium");
assert(!difficultyMatches("Easy", "Hard"), "Easy does not match Hard");

console.log("kbApi.check OK");
