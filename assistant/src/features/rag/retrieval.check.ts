/**
 * Retrieval self-check: exact, paraphrase, related-different, ambiguous, absent.
 * Run: npx tsx src/features/rag/retrieval.check.ts
 */
import type { KbItem } from "../../types";
import { resetEmbeddingIndex, retrievePipeline } from "./pipeline";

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
}

// 2) Paraphrase
{
  const r = retrievePipeline(sample, "Can you describe how the Node event loop works?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 2,
    hybridCacheThreshold: 0.5,
    minSemanticScore: 0.2,
  });
  assert(r.hits[0]?.id === "event-loop", `paraphrase top=${r.hits[0]?.id}`);
}

// 3) Related but different — useCallback vs closure should not confuse with event-loop
{
  const r = retrievePipeline(sample, "Why would I use useCallback in React?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 2,
    minSemanticScore: 0.2,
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
  // May return hits but cached should be null or low confidence
  assert(r.cached == null || r.confidence < 0.95, "ambiguous avoids strong cache");
}

// 5) Absent from KB
{
  const r = retrievePipeline(sample, "How does Kubernetes rolling update work with Istio?", {
    embeddingProvider: "ngram-hash",
    minKeywordScore: 3,
    minSemanticScore: 0.55,
  });
  assert(
    r.cached == null,
    `absent should not cache (got ${r.cached?.id} score=${r.cached?.score})`
  );
  const topId = r.hits[0]?.id;
  assert(
    !topId || r.hits[0]!.score < 0.7,
    `absent top score should be weak (got ${topId} ${r.hits[0]?.score})`
  );
}

console.log("retrieval.check: ok");
