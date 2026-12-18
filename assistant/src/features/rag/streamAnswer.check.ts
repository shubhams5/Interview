/**
 * Hermetic stream-event reducer checks (mocked SSE events, no network).
 * Run: npx tsx src/features/rag/streamAnswer.check.ts
 */
import {
  createStreamAccum,
  markStreamAborted,
  reduceStreamEvent,
  sessionModeFromAnswerType,
} from "./streamAnswer";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

// 1) Normal completion with tokens
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, {
    event: "meta",
    use_llm: true,
    answer_type: "llm_generated",
    answer: "",
  });
  a = reduceStreamEvent(a, { event: "token", token: "Hello" });
  a = reduceStreamEvent(a, { event: "token", token: " world" });
  a = reduceStreamEvent(a, {
    event: "done",
    answer_type: "llm_generated",
    llm_provider: "ollama",
    llm_model: "qwen",
  });
  assert(a.text === "Hello world", "tokens join");
  assert(a.gotToken && a.done && !a.interrupted && !a.fallbackToAsk, "complete ok");
  assert(a.llmProvider === "ollama" && a.llmModel === "qwen", "provider meta");
  assert(sessionModeFromAnswerType(a.answerType) === "llm", "mode llm");
}

// 2) Exact KB immediate — no tokens
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, {
    event: "meta",
    use_llm: false,
    answer_type: "kb_grounded",
    answer: "KB exact answer",
    sources: [
      {
        id: "1",
        question: "Q",
        answer: "KB exact answer",
        topic: "T",
        score: 1,
      },
    ],
  });
  a = reduceStreamEvent(a, { event: "done", answer_type: "kb_grounded" });
  assert(a.kbImmediate && a.text === "KB exact answer", "kb immediate");
  assert(!a.gotToken && a.done, "no tokens");
  assert(sessionModeFromAnswerType(a.answerType) === "kb", "mode kb");
}

// 3) Abort — ignore late events
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, { event: "token", token: "partial" });
  a = markStreamAborted(a);
  a = reduceStreamEvent(a, { event: "token", token: " LATE" });
  a = reduceStreamEvent(a, { event: "done", llm_provider: "x" });
  assert(a.text === "partial", "late ignored after abort");
  assert(a.aborted, "aborted");
}

// 4) Failure before first token → fallbackToAsk
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, {
    event: "meta",
    use_llm: true,
    answer_type: "llm_generated",
  });
  a = reduceStreamEvent(a, { event: "error", error: "429", partial: false });
  assert(a.fallbackToAsk && !a.gotToken && a.done, "fallback to ask");
  assert(!a.interrupted, "not interrupted");
}

// 5) Failure mid-stream → interrupted, keep text, no fallback
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, { event: "token", token: "Half" });
  a = reduceStreamEvent(a, {
    event: "error",
    error: "boom",
    partial: true,
    llm_provider: "openrouter",
  });
  assert(a.text === "Half", "keep partial");
  assert(a.interrupted && !a.fallbackToAsk, "interrupted not fallback");
  assert(a.llmProvider === "openrouter", "provider on error");
}

// 6) Error with KB fallback_answer before tokens
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, {
    event: "error",
    error: "llm down",
    fallback_answer: "KB draft",
  });
  assert(a.text === "KB draft" && !a.fallbackToAsk && a.kbImmediate, "kb fallback");
}

// 7) Meta captures rawTranscript and interpretedQuestion
{
  let a = createStreamAccum();
  a = reduceStreamEvent(a, {
    event: "meta",
    use_llm: true,
    answer_type: "llm_generated",
    diagnostics: {
      retrieval_ms: 12,
      original: "What is next dot j s?",
      normalized_transcript: "What is Next.js?",
    },
  });
  assert(a.rawTranscript === "What is next dot j s?", "raw transcript");
  assert(a.interpretedQuestion === "What is Next.js?", "interpreted question");
}

console.log("streamAnswer.check: ok");
