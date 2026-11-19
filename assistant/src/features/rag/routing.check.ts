/**
 * LLM routing / candidate context self-check (no network).
 * Run: npx tsx src/features/rag/routing.check.ts
 */
import type { KbItem } from "../../types";
import { selectAnswerRecords, analyzeQueryConcepts } from "./answerSelect";
import { resetEmbeddingIndex, retrievePipeline } from "./pipeline";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const sample: KbItem[] = [
  {
    id: "1",
    question: "What is a closure?",
    answer: "A function with lexical scope access.",
    topic: "JavaScript",
    category: "JS",
    score: 0,
  },
  {
    id: "2",
    question: "What are the uses of closures?",
    answer: "Data privacy, partial application, callbacks.",
    topic: "JavaScript",
    category: "JS",
    score: 0,
  },
  {
    id: "3",
    question: "Explain Event Loop.",
    answer: "Call stack, callback queue, microtasks.",
    topic: "JavaScript",
    category: "JS",
    score: 0,
  },
];

resetEmbeddingIndex();

// Exact → direct-kb
{
  const r = retrievePipeline(sample, "What is a closure?", {
    embeddingProvider: "ngram-hash",
    limit: 5,
  });
  assert(r.answerRoute === "direct-kb", `exact route got ${r.answerRoute}`);
  assert(r.usedHits[0]?.question.includes("closure"), "exact used hit");
}

// Related multi-word query keeps KB context on llm-context route
{
  const r = retrievePipeline(sample, "What are the uses of closures?", {
    embeddingProvider: "ngram-hash",
    limit: 5,
  });
  assert(r.hits.length >= 1, "candidates not empty for related query");
  if (r.answerRoute === "llm-context") {
    assert(
      r.usedHits.length + r.selectedHits.length >= 1,
      "llm-context keeps KB context"
    );
  }
  if (r.answerRoute === "direct-kb") {
    assert(r.usedHits.length >= 1, "direct-kb has used hit");
  }
}

// Selection keeps top candidates as retrieved (not discarded for score alone)
{
  const analysis = analyzeQueryConcepts("What is a closure?");
  const fakeHits = sample.map((s, i) => ({
    ...s,
    score: 0.2 - i * 0.01,
    answer: s.answer,
    matchTypes: ["keyword" as const],
    scores: { keyword: 1 },
  }));
  const d = selectAnswerRecords(fakeHits, analysis, {
    minHitScore: 0.5,
    maxSelected: 5,
  });
  assert(d.selected.length >= 1, "low score still selected for single-concept");
  assert(
    d.retrieved.every((h) => h.selectionRole !== "rejected" || h.likelyUnrelated),
    "non-unrelated candidates not hard-rejected"
  );
}

console.log("routing.check: ok");
