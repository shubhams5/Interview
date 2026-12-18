/**
 * ≥40 utterance decisions + dedupe/cooldown (hermetic).
 * Run: npx tsx src/features/session/questionDetector.check.ts
 */
import {
  AutoSubmitGate,
  classifyUtterance,
  cleanQuestionTranscript,
  normalizeUtterance,
  shouldAutoSubmit,
  type DetectKind,
} from "./questionDetector";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

type Case = { u: string; kind: DetectKind; submit?: boolean };

const CASES: Case[] = [
  // questions
  { u: "What is a closure?", kind: "question" },
  { u: "why use React?", kind: "question" },
  { u: "How does the event loop work", kind: "question" },
  { u: "When should I use useMemo?", kind: "question" },
  { u: "Where do you store tokens?", kind: "question" },
  { u: "Which sorting algorithm is stable?", kind: "question" },
  { u: "Who invented TCP?", kind: "question" },
  { u: "Can you explain promises?", kind: "question" },
  { u: "Could you walk through JWT?", kind: "question" },
  { u: "Would Redis help here?", kind: "question" },
  { u: "Should we use Kafka?", kind: "question" },
  { u: "Do you have experience with GraphQL?", kind: "question" },
  { u: "Does Node block on CPU work?", kind: "question" },
  { u: "Did you use TypeScript at work?", kind: "question" },
  { u: "Is Redis single-threaded?", kind: "question" },
  { u: "Are hooks pure functions?", kind: "question" },
  { u: "What are the tradeoffs?", kind: "question" },
  // explain prompts
  { u: "Explain the event loop", kind: "explain" },
  { u: "Describe how React reconciliation works", kind: "explain" },
  { u: "Tell me about yourself", kind: "explain" },
  { u: "Tell me about your last project", kind: "explain" },
  { u: "Walk me through your design", kind: "explain" },
  { u: "Compare REST and GraphQL", kind: "explain" },
  { u: "Difference between TCP and UDP", kind: "explain" },
  { u: "Define idempotency", kind: "explain" },
  // filler
  { u: "okay", kind: "filler" },
  { u: "right", kind: "filler" },
  { u: "thank you", kind: "filler" },
  { u: "thanks", kind: "filler" },
  { u: "yeah", kind: "filler" },
  { u: "got it", kind: "filler" },
  { u: "sure", kind: "filler" },
  { u: "mmhmm", kind: "filler" },
  // fragments
  { u: "hi", kind: "fragment" },
  { u: "what", kind: "fragment" },
  { u: "ok?", kind: "filler" },
  { u: "Yes", kind: "filler" },
  // statements (questionsOnly → no submit)
  { u: "I worked on a payment system last year", kind: "statement", submit: false },
  { u: "We used Kafka for event streaming", kind: "statement", submit: false },
  { u: "My team migrated to Kubernetes", kind: "statement", submit: false },
  { u: "That sounds interesting", kind: "statement", submit: false },
  // empty
  { u: "   ", kind: "empty", submit: false },
  { u: "", kind: "empty", submit: false },
  // more questions / explain
  { u: "How would you scale this service?", kind: "question" },
  { u: "What is the difference between let and const?", kind: "question" },
  { u: "Explain CAP theorem briefly", kind: "explain" },
  { u: "Walk through a rate limiter design", kind: "explain" },
];

assert(CASES.length >= 40, `need ≥40 cases, got ${CASES.length}`);

for (const c of CASES) {
  const r = classifyUtterance(c.u);
  assert(r.kind === c.kind, `"${c.u}" → ${r.kind} want ${c.kind}`);
  const expectSubmit = c.submit ?? (c.kind === "question" || c.kind === "explain");
  assert(
    r.shouldSubmit === expectSubmit,
    `"${c.u}" submit=${r.shouldSubmit} want ${expectSubmit}`
  );
}

// questionsOnly vs everyUtterance vs manual
{
  const stmt = "I built a React dashboard with charts";
  const qOnly = shouldAutoSubmit(stmt, { mode: "questionsOnly" }, []);
  assert(!qOnly.shouldSubmit, "questionsOnly blocks statement");
  const every = shouldAutoSubmit(stmt, { mode: "everyUtterance" }, []);
  assert(every.shouldSubmit, "everyUtterance allows long statement");
  const man = shouldAutoSubmit("What is X?", { mode: "manual" }, []);
  assert(!man.shouldSubmit && man.kind === "manual", "manual blocks all");
}

// dedupe + cooldown via gate
{
  let t = 1_000_000;
  const gate = new AutoSubmitGate(() => t);
  const q = "What is a closure?";
  const a = gate.decide(q, { mode: "questionsOnly", cooldownMs: 3000 });
  assert(a.shouldSubmit, "first ok");
  gate.recordSubmit(q);
  t += 500;
  const b = gate.decide(q, { mode: "questionsOnly", cooldownMs: 3000 });
  assert(b.kind === "cooldown", "cooldown");
  t += 3000;
  const c = gate.decide(q, { mode: "questionsOnly", cooldownMs: 3000 });
  assert(c.kind === "duplicate", "dedupe within 20s");
  t += 20_000;
  const d = gate.decide(q, { mode: "questionsOnly", cooldownMs: 3000 });
  assert(d.shouldSubmit, "after window ok");
}

assert(normalizeUtterance("What is X?!?") === "what is x", "normalize");
assert(
  cleanQuestionTranscript("[system] Next question is What is SSR?") ===
    "What is SSR?",
  "remove audio source label and spoken question preamble"
);
assert(
  cleanQuestionTranscript("1. What is next dot j s?") === "What is next dot j s?",
  "strip leading numbered list prefix"
);
assert(
  cleanQuestionTranscript("Q2: - Explain Node.js") === "Explain Node.js",
  "strip Q-label and bullet"
);
assert(
  cleanQuestionTranscript("Question 3) What is Redis?") === "What is Redis?",
  "strip Question N) label"
);

console.log(`questionDetector.check: ok (${CASES.length} cases)`);
