/**
 * Hermetic check for question latency tracker (no DOM / network).
 * Run: npx tsx src/features/metrics/questionLatency.check.ts
 */
import {
  QUESTION_STAGES,
  QuestionLatencyTracker,
  rememberQuestionLatency,
  summarizeRecentQuestionLatencies,
} from "./questionLatency";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const t = new QuestionLatencyTracker();
t.resetListen();
t.markOnce("first_audio_chunk");
t.markOnce("first_partial_text");
const id = t.begin();
assert(id, "begin returns id");
t.markOnce("final_text");
t.markOnce("question_submitted");
t.markOnce("question_submitted"); // once
const snap1 = t.snapshot();
assert(snap1.stagesMs.question_submitted != null, "submitted marked");
assert(snap1.stagesMs.first_audio_chunk != null, "audio kept across begin");

t.applyBackend(
  {
    request_id: "be-1",
    stages_ms: { retrieval_done: 10, llm_request_sent: 12, first_token: 40, answer_complete: 90 },
    durations_ms: { retrieval_ms: 8, generation_ms: 70 },
    total_ms: 90,
  },
  "be-1"
);
t.markOnce("answer_complete");
const snap2 = t.snapshot();
assert(snap2.backendRequestId === "be-1", "backend id");
assert(snap2.backend?.durations_ms?.retrieval_ms === 8, "backend durations");

rememberQuestionLatency(snap2);
const summary = summarizeRecentQuestionLatencies();
assert(summary.includes("be-1") || summary.includes(snap2.requestId), summary);

for (const s of QUESTION_STAGES) {
  assert(typeof s === "string" && s.length > 0, s);
}

console.log("questionLatency.check: ok");
