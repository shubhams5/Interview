/**
 * Session lifecycle self-check.
 * Run: npx tsx src/features/session/lifecycle.check.ts
 */
import {
  answerDisplayText,
  applyBeginListen,
  applyClear,
  applyComplete,
  applyFinalUtterance,
  applyFinalizing,
  applyPartial,
  applyStreaming,
  beginSubmit,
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

console.log("lifecycle.check: ok");
