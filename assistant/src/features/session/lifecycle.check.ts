/**
 * Session lifecycle self-check.
 * Run: npx tsx src/features/session/lifecycle.check.ts
 */
import {
  createStreamAccum,
  markStreamAborted,
  reduceStreamEvent,
  sessionModeFromAnswerType,
} from "../rag/streamAnswer";
import {
  isReasoningModelName,
  nextSlowTtftStreak,
  SLOW_TTFT_STREAK,
} from "../llm/provider";
import {
  answerDisplayText,
  answerSourceLabel,
  applyBeginListen,
  applyClear,
  applyComplete,
  applyFinalUtterance,
  applyFinalizing,
  applyInterrupted,
  applyPartial,
  applyStreaming,
  beginSubmit,
  combineFinalizedUtterances,
  combineUtteranceParts,
  createSession,
  resolveManualQuestion,
  shouldSubmitUtterance,
} from "./lifecycle";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

// 1) Partial does not replace submitted question
{
  let s = createSession();
  s = beginSubmit(s, "What is a closure?");
  s = { ...s, answer: "A function with lexical scope.", status: "complete" };
  s = applyPartial(s, "next sentence being spoken");
  assert(s.submittedQuestion === "What is a closure?", "partial keeps question");
  assert(s.answer.startsWith("A function"), "partial keeps answer");
  assert(s.livePartial.includes("next sentence"), "partial updates live");
}

// 2) Final creates finalized utterance
{
  let s = createSession();
  s = applyFinalUtterance(s, "Explain the event loop");
  assert(s.finalizedUtterance === "Explain the event loop", "final utterance");
  assert(s.sessionTranscript.includes("event loop"), "session grows");
  assert(s.livePartial === "", "clears live");
}

// 3) Question remains visible while listening (display)
{
  let s = beginSubmit(createSession(), "Why useCallback?");
  s = applyComplete(s, s.requestId, s.clearEpoch, {
    answer: "Stable function identity.",
    status: "complete",
  });
  s = applyPartial(s, "um continuing to talk");
  assert(s.submittedQuestion === "Why useCallback?", "q visible while live");
  assert(answerDisplayText(s, true) === "Stable function identity.", "answer stays while listening");
}

// 4) Second question does not corrupt guard — old request ignored
{
  let s = beginSubmit(createSession(), "Q1");
  const firstId = s.requestId;
  const epoch = s.clearEpoch;
  s = beginSubmit(s, "Q2");
  s = applyStreaming(s, firstId, epoch, "STALE ANSWER");
  assert(s.answer !== "STALE ANSWER", "stale stream ignored");
  assert(s.submittedQuestion === "Q2", "q2 current");
}

// 5) Clear removes question and answer
{
  let s = beginSubmit(createSession(), "Q");
  s = applyComplete(s, s.requestId, s.clearEpoch, { answer: "A" });
  s = applyClear(s);
  assert(!s.submittedQuestion && !s.answer && !s.livePartial, "clear wipes");
}

// 6) Clear cancels pending via epoch
{
  let s = beginSubmit(createSession(), "Q");
  const id = s.requestId;
  const epochBefore = s.clearEpoch;
  s = applyClear(s);
  s = applyComplete(s, id, epochBefore, { answer: "LATE" });
  assert(s.answer !== "LATE", "late complete blocked");
}

// 7) Late responses cannot restore cleared content
{
  let s = beginSubmit(createSession(), "Q");
  const id = s.requestId;
  const epoch = s.clearEpoch;
  s = applyClear(s);
  s = applyStreaming(s, id, epoch, "nope");
  assert(!s.answer, "late stream blocked after clear");
}

// 8) Long questions not truncated by lifecycle
{
  const long = "Explain ".repeat(40) + "the design?";
  assert(long.length > 200, "fixture long");
  let s = applyFinalUtterance(createSession(), long);
  assert(s.finalizedUtterance === long.trim(), "no silent truncation");
}

// 9) Multi-sentence utterance kept intact
{
  const multi = "First point about React. Second, how does the fiber tree work?";
  let s = applyFinalUtterance(createSession(), multi);
  assert(s.finalizedUtterance === multi, "multi-sentence intact");
  assert(shouldSubmitUtterance(multi, ""), "multi submits");
}

// 10) Clear does not imply mic stop (lifecycle has no mic flag — structural)
{
  let s = applyClear(beginSubmit(createSession(), "Q"));
  assert(s.status === "idle", "clear idle — mic owned by UI layer");
}

// shouldSubmit rejects tiny / duplicate
assert(!shouldSubmitUtterance("hi", ""), "too short");
assert(!shouldSubmitUtterance("What is X?", "What is X?"), "duplicate");

// 11) combine drops adjacent dups, keeps legit repeats / supersets
assert(
  combineUtteranceParts(["What is a closure", "What is a closure"]) === "What is a closure",
  "adjacent dup"
);
assert(
  combineUtteranceParts(["What is", "What is a closure?"]) === "What is a closure?",
  "superset replaces"
);
assert(
  combineUtteranceParts(["say hello", "hello again"]) === "say hello hello again",
  "legit repeat kept"
);
assert(
  combineFinalizedUtterances(
    ["What is SSR?"],
    "What is SSR?",
    "[system] What is SSR?"
  ) === "What is SSR?",
  "provider final supersedes duplicate source-labeled partial"
);
assert(
  combineFinalizedUtterances([], "", "[system] What is SSR?") === "What is SSR?",
  "source label removed from partial fallback"
);

// 12) Manual Ask priority
assert(
  resolveManualQuestion(" edited ", "finalized", "live") === "edited",
  "draft wins"
);
assert(
  resolveManualQuestion("  ", "finalized Q", "live") === "finalized Q",
  "finalized next"
);
assert(resolveManualQuestion("", "", "live partial") === "live partial", "live fallback");

// 13) Begin listen keeps answer; finalizing status
{
  let s = beginSubmit(createSession(), "Old Q");
  s = applyComplete(s, s.requestId, s.clearEpoch, { answer: "Old A" });
  s = applyBeginListen(s);
  assert(s.submittedQuestion === "Old Q", "q kept on listen");
  assert(s.answer === "Old A", "answer kept on listen");
  assert(s.finalizedUtterance === "", "utterance reset");
  s = applyFinalizing(s);
  assert(s.status === "finalizing", "finalizing");
  assert(answerDisplayText(s, false) === "Old A", "answer visible while finalizing");
}

// 14) Stream: normal completion + provider badge
{
  let s = beginSubmit(createSession(), "What is X?");
  const id = s.requestId;
  const epoch = s.clearEpoch;
  let acc = createStreamAccum();
  acc = reduceStreamEvent(acc, {
    event: "meta",
    use_llm: true,
    answer_type: "llm_generated",
  });
  acc = reduceStreamEvent(acc, { event: "token", token: "A" });
  s = applyStreaming(s, id, epoch, acc.text);
  acc = reduceStreamEvent(acc, {
    event: "done",
    llm_provider: "ollama",
    llm_model: "qwen2.5",
  });
  s = applyComplete(s, id, epoch, {
    answer: acc.text,
    mode: sessionModeFromAnswerType(acc.answerType),
    llmProvider: acc.llmProvider,
    llmModel: acc.llmModel,
  });
  assert(s.answer === "A", "stream complete answer");
  assert(answerSourceLabel(s)?.includes("ollama"), "provider in label");
  assert(answerSourceLabel(s)?.includes("qwen2.5"), "model in label");
}

// 15) Stream: abort on new question — stale tokens ignored
{
  let s = beginSubmit(createSession(), "Q1");
  const id1 = s.requestId;
  const epoch = s.clearEpoch;
  s = beginSubmit(s, "Q2");
  let acc = createStreamAccum();
  acc = reduceStreamEvent(acc, { event: "token", token: "stale" });
  acc = markStreamAborted(acc);
  s = applyStreaming(s, id1, epoch, acc.text);
  assert(s.answer !== "stale", "aborted q1 ignored");
  assert(s.submittedQuestion === "Q2", "q2 current");
}

// 16) Stream: fail before token → lifecycle stays searching until ask fills (no interrupt)
{
  let acc = createStreamAccum();
  acc = reduceStreamEvent(acc, { event: "error", error: "down" });
  assert(acc.fallbackToAsk, "ask fallback flag");
}

// 17) Stream: mid-stream fail → interrupted keeps partial, no second answer
{
  let s = beginSubmit(createSession(), "Q");
  const id = s.requestId;
  const epoch = s.clearEpoch;
  let acc = createStreamAccum();
  acc = reduceStreamEvent(acc, { event: "token", token: "Half answer" });
  s = applyStreaming(s, id, epoch, acc.text, { mode: "llm" });
  acc = reduceStreamEvent(acc, { event: "error", error: "cut", partial: true });
  s = applyInterrupted(s, id, epoch, {
    answer: acc.text,
    mode: "llm",
    llmProvider: "openrouter",
  });
  assert(s.interrupted, "interrupted");
  assert(s.answer === "Half answer", "partial kept");
  assert(answerSourceLabel(s)?.includes("interrupted"), "interrupted label");
  assert(!acc.fallbackToAsk, "no ask fallback after tokens");
}

// 18) Reasoning model warning + TTFT chip + 3-slow-TTFT streak
{
  assert(isReasoningModelName("openai/gpt-oss-20b"), "gpt-oss is reasoning");
  assert(isReasoningModelName("deepseek/deepseek-r1"), "r1 is reasoning");
  assert(isReasoningModelName("o3-mini"), "o3 is reasoning");
  assert(isReasoningModelName("qwq-32b"), "qwq is reasoning");
  assert(!isReasoningModelName("llama-3.1-8b-instant"), "llama instant not reasoning");
  assert(!isReasoningModelName("openai/gpt-4o-mini"), "gpt-4o-mini not reasoning");

  let streak = 0;
  streak = nextSlowTtftStreak(streak, 2500, true);
  streak = nextSlowTtftStreak(streak, 2200, true);
  assert(streak < SLOW_TTFT_STREAK, "two slow not yet warning");
  streak = nextSlowTtftStreak(streak, 3100, true);
  assert(streak >= SLOW_TTFT_STREAK, "three consecutive >2s triggers hint");
  streak = nextSlowTtftStreak(streak, 400, true);
  assert(streak === 0, "fast answer resets streak");

  let s = beginSubmit(createSession(), "Q");
  s = applyComplete(s, s.requestId, s.clearEpoch, {
    answer: "Ans",
    mode: "llm",
    llmProvider: "groq",
    llmModel: "llama-3.1-8b-instant",
    ttftMs: 412.4,
  });
  assert(answerSourceLabel(s)?.includes("412ms"), "ttft shown in answer chip");
}

console.log("lifecycle.check: ok");
