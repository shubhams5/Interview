/**
 * KB retrieval evaluation against bundled v2 + paraphrase suites.
 * Run: npx tsx src/features/rag/kb.eval.check.ts
 */
import { resetKbFromV2, getKbItems } from "../kb/store";
import { resetEmbeddingIndex, retrievePipeline, type RetrievalConfig } from "./pipeline";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

resetKbFromV2();
resetEmbeddingIndex();
const kb = getKbItems();
assert(kb.length >= 300, `kb size ${kb.length}`);

function findIds(re: RegExp): string[] {
  return kb.filter((i) => re.test(i.question)).map((i) => i.id);
}

const closureIds = findIds(/closur/i);
const debounceIds = findIds(/debounc/i);
assert(closureIds.length >= 1, "fixture has closure");
assert(debounceIds.length >= 1, "fixture has debounce");

type Case = {
  q: string;
  expectIds: string[];
  maxRank?: number;
  allowAbsent?: boolean;
  forbidHigh?: boolean;
};

const suite: Case[] = [
  { q: "closure", expectIds: closureIds, maxRank: 1 },
  { q: "What is closure?", expectIds: closureIds, maxRank: 1 },
  { q: "Explain closures.", expectIds: closureIds, maxRank: 1 },
  { q: "What are JavaScript closures?", expectIds: closureIds, maxRank: 3 },
  { q: "Explain how closures work in JavaScript.", expectIds: closureIds, maxRank: 3 },
  { q: "debounce", expectIds: debounceIds, maxRank: 1 },
  { q: "What is debounce?", expectIds: debounceIds, maxRank: 1 },
  { q: "Explain debouncing.", expectIds: debounceIds, maxRank: 2 },
  { q: "How does a debounce function work?", expectIds: debounceIds, maxRank: 3 },
  { q: "Difference between debounce and throttle.", expectIds: debounceIds, maxRank: 3 },
  {
    q: "JavaScript event loop",
    expectIds: findIds(/event loop/i),
    maxRank: 3,
  },
  { q: "Promise.all", expectIds: findIds(/promise\.?all/i), maxRank: 5 },
  { q: "React useEffect", expectIds: findIds(/useeffect/i), maxRank: 5 },
  {
    q: "Node.js streams",
    expectIds: findIds(/stream/i),
    maxRank: 5,
    allowAbsent: findIds(/stream/i).length === 0,
  },
  {
    q: "MongoDB indexing",
    expectIds: findIds(/mongo/i),
    maxRank: 5,
    allowAbsent: findIds(/mongo/i).length === 0,
  },
  {
    q: "SQL joins",
    expectIds: findIds(/\bjoins?\b/i),
    maxRank: 5,
    allowAbsent: findIds(/\bjoins?\b/i).length === 0,
  },
  {
    q: "Microservices architecture",
    expectIds: findIds(/microservice/i),
    maxRank: 5,
    allowAbsent: findIds(/microservice/i).length === 0,
  },
  {
    q: "What is the capital of Mars?",
    expectIds: [],
    allowAbsent: true,
    forbidHigh: true,
  },
  {
    q: "How does Kubernetes rolling update work with Istio?",
    expectIds: [],
    allowAbsent: true,
    forbidHigh: true,
  },
];

const modes: Array<{ name: string; cfg: RetrievalConfig }> = [
  { name: "hybrid", cfg: { embeddingProvider: "ngram-hash" } },
  { name: "keyword", cfg: { embeddingProvider: "none", disableNgram: true } },
  {
    name: "ngram",
    cfg: {
      embeddingProvider: "ngram-hash",
      // Still runs keyword; pure ngram-only not a real mode — measure hybrid with ngram on
      minKeywordScore: 99,
      minNgramScore: 0.25,
    },
  },
];

function evalSuite(cfg: RetrievalConfig) {
  let recall1 = 0;
  let recall5 = 0;
  let mrr = 0;
  let precHits = 0;
  let precDenom = 0;
  let highFp = 0;
  let directKb = 0;
  let scored = 0;
  const latencies: number[] = [];

  for (const c of suite) {
    const r = retrievePipeline(kb, c.q, cfg);
    latencies.push(r.retrievalMs);
    if (r.cached) directKb += 1;

    if (c.forbidHigh && r.confidenceBand === "high") highFp += 1;

    if (!c.expectIds.length) {
      scored += 1;
      continue;
    }

    scored += 1;
    const rank = r.hits.findIndex((h) => c.expectIds.includes(h.id));
    if (rank === 0) recall1 += 1;
    if (rank >= 0 && rank < 5) recall5 += 1;
    if (rank >= 0) mrr += 1 / (rank + 1);

    const top5 = r.hits.slice(0, 5);
    precDenom += top5.length;
    precHits += top5.filter((h) => c.expectIds.includes(h.id)).length;

    if (c.maxRank != null && rank >= 0) {
      assert(
        rank < c.maxRank,
        `"${c.q}" rank ${rank + 1} > max ${c.maxRank} (top=${r.hits[0]?.question})`
      );
    } else if (!c.allowAbsent) {
      assert(rank >= 0, `"${c.q}" missing expected ids; top=${r.hits[0]?.question}`);
    }
  }

  const avgLat = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)];

  return {
    recallAt1: Number((recall1 / scored).toFixed(3)),
    recallAt5: Number((recall5 / scored).toFixed(3)),
    mrr: Number((mrr / scored).toFixed(3)),
    precisionAt5: precDenom ? Number((precHits / precDenom).toFixed(3)) : 0,
    highConfidenceFalsePositives: highFp,
    directKbPct: Number((directKb / suite.length).toFixed(3)),
    retrievalLatencyMs: {
      avg: Math.round(avgLat * 100) / 100,
      p95: Math.round(p95 * 100) / 100,
    },
  };
}

// Critical hybrid assertions for the four failing queries
{
  resetEmbeddingIndex();
  for (const q of ["what is debounce", "What is closure?", "debounce", "closure"]) {
    const r = retrievePipeline(kb, q, { embeddingProvider: "ngram-hash" });
    const expect = /debounc/i.test(q) ? debounceIds : closureIds;
    assert(
      expect.includes(r.hits[0]?.id || ""),
      `hybrid "${q}" top="${r.hits[0]?.question}" mode=${r.mode} conf=${r.confidence}`
    );
    assert(r.mode !== "ngram", `hybrid "${q}" must not be ngram-only noise`);
    assert(r.answerRoute === "direct-kb", `single "${q}" → direct-kb`);
  }
}

// Multi-record selection: comparison must not Direct-KB on incomplete top hit
{
  resetEmbeddingIndex();
  const r = retrievePipeline(kb, "What is the difference between var, let and const?", {
    embeddingProvider: "ngram-hash",
  });
  assert(r.queryAnalysis?.intent === "comparison", "var/let/const comparison intent");
  assert(
    r.answerRoute === "llm-context" ||
      (r.answerRoute === "direct-kb" && (r.conceptCoverage ?? 0) >= 0.99),
    `var/let/const route=${r.answerRoute} cov=${r.conceptCoverage} selected=${r.selectedHits.length} concepts=${(r.queryAnalysis?.concepts || []).join("|")}`
  );
  if (r.answerRoute === "llm-context") {
    assert(r.selectedHits.length >= 1, "selected ≥1");
    assert(r.usedHits.length === r.selectedHits.length, "used == selected for context");
  }
}

{
  resetEmbeddingIndex();
  const r = retrievePipeline(kb, "What is the difference between debounce and throttle?", {
    embeddingProvider: "ngram-hash",
  });
  assert(
    r.answerRoute !== "direct-kb" || (r.conceptCoverage ?? 0) >= 0.99,
    `debounce/throttle must not direct on partial (route=${r.answerRoute})`
  );
}

const report: Record<string, unknown> = { kbSize: kb.length };
for (const m of modes) {
  resetEmbeddingIndex();
  if (m.name === "ngram") {
    // Soft metrics only — ngram-hash is not neural semantic
    const soft = evalSuite({
      embeddingProvider: "ngram-hash",
      minNgramScore: 0.3,
    });
    report[m.name] = { ...soft, note: "lexical n-gram channel (not neural)" };
    continue;
  }
  report[m.name] = evalSuite(m.cfg);
}

assert(
  (report.hybrid as { highConfidenceFalsePositives: number }).highConfidenceFalsePositives === 0,
  "hybrid high FP"
);
assert((report.hybrid as { recallAt1: number }).recallAt1 >= 0.5, "hybrid recall@1");

// Exact sample accuracy
{
  resetEmbeddingIndex();
  let exactN = 0;
  let exactHit = 0;
  const sampleN = Math.min(40, kb.length);
  for (let i = 0; i < sampleN; i += 1) {
    const item = kb[Math.floor((i * 7) % kb.length)]!;
    exactN += 1;
    const r = retrievePipeline(kb, item.question, { embeddingProvider: "ngram-hash" });
    if (r.cached?.id === item.id || r.exact?.id === item.id || r.hits[0]?.id === item.id) {
      exactHit += 1;
    }
  }
  assert(exactHit / exactN >= 0.9, `exact accuracy ${exactHit}/${exactN}`);
  report.exactAccuracy = Number((exactHit / exactN).toFixed(3));
}

console.log("kb.eval.check: ok");
console.log(JSON.stringify(report, null, 2));
