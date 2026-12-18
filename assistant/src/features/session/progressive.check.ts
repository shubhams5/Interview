/**
 * Progressive answer UI state self-check (no network).
 * Run: npx tsx src/features/session/progressive.check.ts
 */
import {
  answerDisplayText,
  answerSourceLabel,
  applyComplete,
  applyStreaming,
  beginSubmit,
  createSession,
} from "./lifecycle";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

// KB shows immediately; enhance keeps it until meaningful stream
{
  let s = beginSubmit(createSession(), "What is a closure?");
  const id = s.requestId;
  const epoch = s.clearEpoch;
  s = applyComplete(s, id, epoch, {
    answer: "A closure is a function with lexical scope.",
    mode: "kb-enhancing",
    enhancing: true,
  });
  assert(answerDisplayText(s, false).includes("lexical"), "KB visible");
  assert(answerSourceLabel(s) === "KB Grounded", "KB badge");
  assert(s.enhancing === true, "enhancing flag");

  // Stale enhance ignored
  s = beginSubmit(s, "What is a Promise?");
  const id2 = s.requestId;
  s = applyStreaming(s, id, epoch, "STALE ENHANCE");
  assert(s.answer !== "STALE ENHANCE", "stale enhance ignored");
  assert(s.submittedQuestion === "What is a Promise?", "new q wins");

  s = applyComplete(s, id2, s.clearEpoch, {
    answer: "Promise KB answer",
    mode: "kb",
    enhancing: false,
    enhanceError: "Enhancement failed: timeout",
  });
  assert(s.answer === "Promise KB answer", "KB kept on fail");
  assert(answerSourceLabel(s) === "KB Grounded", "still KB");
  assert(Boolean(s.enhanceError), "non-blocking fail status");
}

// Hybrid (KB + LLM) label after stream
{
  let s = beginSubmit(createSession(), "Q");
  s = applyComplete(s, s.requestId, s.clearEpoch, {
    answer: "enhanced text",
    mode: "ai-enhanced",
    enhancing: false,
  });
  assert(answerSourceLabel(s) === "Hybrid (KB + LLM)", "Hybrid badge");
}

console.log("progressive.check: ok");
