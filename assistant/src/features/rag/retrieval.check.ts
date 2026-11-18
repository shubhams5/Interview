/**
 * Retrieval self-check: exact, paraphrase, related-different, ambiguous, absent.
 * Run: npx tsx src/features/rag/retrieval.check.ts
 */
import type { KbItem } from "../../types";
import { resetEmbeddingIndex, retrievePipeline } from "./pipeline";
import { normalizeQuery } from "./queryNormalize";

const sample: KbItem[] = [
  {
    id: "event-loop",
    topic: "Node js",
    category: "Node Runtime",
    question: "Explain Event Loop.",
    answer: "The Event Loop moves ready callbacks to the call stack when empty.",
    tags: ["node", "event-loop"],
  },
  {
    id: "usecallback",
    topic: "React",
    category: "Hooks",
    question: "Why useCallback?",
    answer: "useCallback keeps function identity stable across renders.",
    tags: ["react"],
  },
  {
    id: "closure",
    topic: "JavaScript",
    category: "Core",
    question: "What is a closure?",
    answer: "A closure is a function plus its lexical environment.",
    tags: ["js"],
  },
  {
    id: "debounce",
    topic: "JavaScript",
    category: "Performance",
    question: "What is debounce?",
    answer: "Debounce delays invoking a function until after a wait period of quiet.",
    tags: ["js", "debounce"],
  },
  {
    id: "promises",
    topic: "JavaScript",
    category: "Async",
    question: "Explain Promises.",
    answer: "A Promise represents a future value with pending, fulfilled, rejected states.",
    tags: ["async"],
  },
];

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

resetEmbeddingIndex();

assert(
  normalizeQuery("What is closure?").canonical.includes("closure"),
  "normalize strips prefix"
);

// 1) Exact
{
  const r = retrievePipeline(sample, "Explain Event Loop.", {
    embeddingProvider: "ngram-hash",
    fastPathThreshold: 12,
  });
  assert(r.exact?.id === "event-loop", "exact match event-loop");
  assert(r.cached?.id === "event-loop", "exact caches");
  assert(r.mode === "exact", "mode exact");
  assert(r.confidenceBand === "high", "exact is high confidence");
  assert(r.answerRoute === "direct-kb", "exact route direct");
}

// 2) Paraphrase
{
  const r = retrievePipeline(sample, "Can you describe how the Node event loop works?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 2,
    hybridCacheThreshold: 0.5,
    minNgramScore: 0.2,
  });
  assert(r.hits[0]?.id === "event-loop", `paraphrase top=${r.hits[0]?.id}`);
}

// 3) Related but different — useCallback vs closure should not confuse with event-loop
{
  const r = retrievePipeline(sample, "Why would I use useCallback in React?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 2,
    minNgramScore: 0.2,
  });
  assert(r.hits[0]?.id === "usecallback", `related top=${r.hits[0]?.id}`);
  assert(r.hits[0]?.id !== "event-loop", "not event-loop");
}

// 4) Ambiguous — short query; should not force high-confidence cache blindly
{
  const r = retrievePipeline(sample, "explain", {
    embeddingProvider: "ngram-hash",
    fastPathThreshold: 12,
    hybridCacheThreshold: 0.95,
  });
  assert(r.cached == null || r.confidence < 0.95, "ambiguous avoids strong cache");
}

// 5) Absent from KB
{
  const r = retrievePipeline(sample, "How does Kubernetes rolling update work with Istio?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 3,
    minNgramScore: 0.55,
  });
  assert(
    r.cached == null,
    `absent should not cache (got ${r.cached?.id} score=${r.cached?.score})`
  );
  assert(r.answerRoute !== "direct-kb", "absent not direct-kb");
  const topId = r.hits[0]?.id;
  assert(
    !topId || r.confidenceBand !== "high",
    `absent must not be high confidence (got ${topId} ${r.confidence})`
  );
}

// 6) Closure / debounce paraphrases must rank correctly (regression)
for (const [q, id] of [
  ["closure", "closure"],
  ["What is closure?", "closure"],
  ["Explain closures.", "closure"],
  ["debounce", "debounce"],
  ["what is debounce", "debounce"],
  ["What is debounce?", "debounce"],
] as const) {
  const r = retrievePipeline(sample, q, { embeddingProvider: "ngram-hash" });
  assert(r.hits[0]?.id === id, `${q} → top=${r.hits[0]?.id} want ${id}`);
  assert(r.mode !== "ngram" || (r.hits[0]?.scores?.keyword ?? 0) > 0, `${q} not ngram-only noise`);
  assert(r.usedHits.length >= 1, `${q} should use ≥1 record`);
  assert(r.answerRoute === "direct-kb", `${q} single-concept → direct-kb (got ${r.answerRoute})`);
}

// 7) Multi-concept comparison must not Direct-KB on a partial top hit
{
  const sample2: KbItem[] = [
    ...sample,
    {
      id: "let-var",
      topic: "JavaScript",
      category: "Core",
      question: "What is the difference between let and var?",
      answer: "let is block-scoped; var is function-scoped.",
      tags: ["let", "var"],
    },
    {
      id: "const-immut",
      topic: "JavaScript",
      category: "Core",
      question: "Does the const variable make the value immutable?",
      answer: "const binds immutably; object contents may still mutate.",
      tags: ["const"],
    },
    {
      id: "redeclare-let-const",
      topic: "JavaScript",
      category: "Core",
      question: "Can I redeclare let and const variables?",
      answer: "No, redeclaring let/const in the same scope throws.",
      tags: ["let", "const"],
    },
  ];
  resetEmbeddingIndex();
  const r = retrievePipeline(sample2, "What is the difference between var let const", {
    embeddingProvider: "ngram-hash",
  });
  assert(r.queryAnalysis?.intent === "comparison", "var/let/const intent comparison");
  assert(
    (r.queryAnalysis?.concepts || []).some((c) => c.includes("var")),
    "concept var"
  );
  assert(
    (r.queryAnalysis?.concepts || []).some((c) => c.includes("let")),
    "concept let"
  );
  assert(
    (r.queryAnalysis?.concepts || []).some((c) => c.includes("const")),
    "concept const"
  );
  assert(r.answerRoute !== "direct-kb" || r.usedHits.length === 1, "no false direct on partial");
  assert(
    r.answerRoute === "llm-context" || r.answerRoute === "llm-fallback",
    `comparison route not direct-partial (got ${r.answerRoute})`
  );
  if (r.answerRoute === "llm-context") {
    assert(r.selectedHits.length >= 2, `comparison should select ≥2 got ${r.selectedHits.length}`);
    assert(
      r.usedHits.every((h) => r.selectedHits.some((s) => s.id === h.id)),
      "used ⊆ selected"
    );
  }
}

// 8) Unrelated → no used KB citations
{
  resetEmbeddingIndex();
  const r = retrievePipeline(sample, "What is the capital of Mars?", {
    embeddingProvider: "ngram-hash",
  });
  assert(r.answerRoute === "llm-fallback" || r.usedHits.length === 0, "mars no kb use");
}

console.log("retrieval.check: ok");
