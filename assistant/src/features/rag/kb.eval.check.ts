/**
 * KB retrieval evaluation against bundled v2 (migrated in-memory).
 * Run: npx tsx src/features/rag/kb.eval.check.ts
 */
import { resetKbFromV2, getKbItems } from "../kb/store";
import { resetEmbeddingIndex, retrievePipeline } from "./pipeline";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

resetKbFromV2();
resetEmbeddingIndex();
const kb = getKbItems();
assert(kb.length >= 300, `kb size ${kb.length}`);

const fixtures = [
  { q: kb[0].question, expectId: kb[0].id, kind: "exact" as const },
  {
    q: "Tell me about yourself please",
    expectId: "first-round-intro-two-minute-introduction-gs4rpi",
    kind: "paraphrase" as const,
  },
  { q: "What is the capital of Mars?", expectId: null, kind: "absent" as const },
];

let exactOk = 0;
let recallHits = 0;
let highFp = 0;
let noLlm = 0;
const latencies: number[] = [];

for (const f of fixtures) {
  const r = retrievePipeline(kb, f.q, { embeddingProvider: "ngram-hash" });
  latencies.push(r.retrievalMs);
  if (f.kind === "exact") {
    if (r.exact?.id === f.expectId || r.cached?.id === f.expectId) exactOk += 1;
  }
  if (f.kind === "paraphrase") {
    if (r.hits.some((h) => h.id === f.expectId)) recallHits += 1;
  }
  if (f.kind === "absent") {
    if (r.confidenceBand === "high") highFp += 1;
  }
  if (r.cached) noLlm += 1;
}

// Sample 20 random exact questions from KB
let exactN = 0;
let exactHit = 0;
let mrrSum = 0;
const sampleN = Math.min(40, kb.length);
for (let i = 0; i < sampleN; i += 1) {
  const item = kb[Math.floor((i * 7) % kb.length)];
  exactN += 1;
  const r = retrievePipeline(kb, item.question, { embeddingProvider: "ngram-hash" });
  latencies.push(r.retrievalMs);
  if (r.cached?.id === item.id || r.exact?.id === item.id) {
    exactHit += 1;
    noLlm += 1;
  }
  const rank = r.hits.findIndex((h) => h.id === item.id);
  if (rank >= 0) {
    recallHits += 1;
    mrrSum += 1 / (rank + 1);
  }
}

const avgLat = latencies.reduce((a, b) => a + b, 0) / latencies.length;
const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)];

assert(exactOk >= 1, "fixture exact");
assert(highFp === 0, "absent must not be high confidence");
assert(exactHit / exactN >= 0.9, `exact accuracy ${exactHit}/${exactN}`);

console.log("kb.eval.check: ok");
console.log(
  JSON.stringify(
    {
      kbSize: kb.length,
      exactAccuracy: Number((exactHit / exactN).toFixed(3)),
      recallAt5Approx: Number((recallHits / (exactN + 1)).toFixed(3)),
      mrr: Number((mrrSum / exactN).toFixed(3)),
      highConfidenceFalsePositives: highFp,
      answeredWithoutLlmSample: noLlm,
      retrievalLatencyMs: { avg: Math.round(avgLat * 100) / 100, p95: Math.round(p95 * 100) / 100 },
    },
    null,
    2
  )
);
