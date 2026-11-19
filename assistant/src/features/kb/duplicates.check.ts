/**
 * Duplicate detection self-check.
 * Run: npx tsx src/features/kb/duplicates.check.ts
 */
import {
  classifyDuplicate,
  findDuplicateInStore,
  mergeExactDuplicateGroups,
  mergeProvenance,
} from "./duplicates";
import type { KbRecord } from "./types";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function rec(partial: Partial<KbRecord> & { id: string; question: string }): KbRecord {
  return {
    answer: partial.answer || "A",
    topic: partial.topic || "JavaScript",
    version: 3,
    status: "active",
    ...partial,
  };
}

// Exact: punctuation / case
{
  const a = rec({ id: "1", question: "What is a closure?" });
  const b = rec({ id: "2", question: "what is a closure" });
  assert(classifyDuplicate(a, b).kind === "exact", "punct/case exact");
}

// Near: wording variants
{
  const a = rec({ id: "1", question: "What is closure?" });
  const b = rec({ id: "2", question: "What are closures?" });
  const c = rec({ id: "3", question: "Explain closures." });
  const ab = classifyDuplicate(a, b);
  const ac = classifyDuplicate(a, c);
  assert(ab.kind === "near" || ab.kind === "exact", `closure/closures got ${ab.kind}`);
  assert(ac.kind === "near" || ac.kind === "exact", `explain closures got ${ac.kind}`);
}

// Distinct: uses / privacy stay separate
{
  const a = rec({ id: "1", question: "What is closure?" });
  const b = rec({ id: "2", question: "What are the uses of closures?" });
  const c = rec({
    id: "3",
    question: "How do closures help implement data privacy?",
  });
  assert(classifyDuplicate(a, b).kind !== "exact", "uses not exact");
  assert(
    classifyDuplicate(a, b).kind === "related" || classifyDuplicate(a, b).kind === "none",
    "uses stay separate"
  );
  assert(classifyDuplicate(a, c).kind !== "exact", "privacy not exact");
  assert(classifyDuplicate(a, c).kind !== "near", "privacy not near-merge");
}

// Provenance merge keeps sources
{
  const a = rec({
    id: "1",
    question: "What is a Promise?",
    source: { repository: "repo-a", file: "a.md" },
  });
  const b = rec({
    id: "2",
    question: "What is a Promise?",
    answer: "Longer answer content here that is substantially more detailed.",
    source: { repository: "repo-b", file: "b.md" },
  });
  const m = mergeProvenance(a, b);
  assert((m.sources || []).length >= 2, "sources retained");
  assert(m.id === "1", "canonical id stable");
}

// Store find + group merge
{
  const store = [
    rec({ id: "a", question: "What is hoisting?", origin: "bundled" }),
    rec({
      id: "b",
      question: "What is hoisting?",
      origin: "imported",
      source: { repository: "other" },
    }),
  ];
  const hit = findDuplicateInStore(
    rec({ id: "c", question: "what is hoisting" }),
    store
  );
  assert(hit?.kind === "exact", "store exact");
  const { records, merged } = mergeExactDuplicateGroups(store);
  assert(merged === 1, "merged one");
  assert(records.length === 1, "one canonical left");
  assert((records[0]!.sources || []).length >= 1 || records[0]!.source, "source kept");
}

console.log("duplicates.check: ok");
