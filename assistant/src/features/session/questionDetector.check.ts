/**
 * ≥40 utterance decisions + dedupe/cooldown (hermetic).
 * Run: npx tsx src/features/session/questionDetector.check.ts
 */
import {
  AutoSubmitGate,
  classifyUtterance,
  cleanQuestionTranscript,
  isLongIgnoredStatement,
  looksUtteranceComplete,
  normalizeUtterance,
  resolveSubmitPauseMs,
  shouldAutoSubmit,
  type DetectKind,
} from "./questionDetector";
import { combineUtteranceParts } from "./lifecycle";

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

// Scenario utterances (32 cases: starters, with/without '?', >=15-word closing requests, statements)
type ScenarioCase = {
  segments: string[];
  submit: boolean;
  completePause: boolean;
};

const SCENARIO_CASES: ScenarioCase[] = [
  {
    segments: ["Suppose you are building a payment service", "and traffic spikes 10x, how would you handle retries?"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Suppose you have an API gateway that starts timing out under load"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Imagine a user uploads a 2GB video and the connection drops halfway through"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Imagine your Redis cluster loses a primary node during peak checkout, what happens"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Let's say a downstream webhook returns 503 intermittently", "how should we queue it"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Say you need to migrate a 500 million row Postgres table without downtime"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Assume two microservices both update the same customer balance concurrently"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Consider an e-commerce cart where inventory reservations expire after ten minutes"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["You are building a real-time collaborative editor for a distributed team"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["You have a React dashboard re-rendering on every WebSocket message", "how do you optimize it"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["In a system where multiple workers poll the same job table, what would you do"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["In your project we noticed slow p99 queries on the orders endpoint, how can you fix them"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Given that read traffic is twenty times write traffic across three regions"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Given that JWTs cannot be revoked before expiry, how would you log out a compromised session?"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Suppose our Kafka consumer lags behind during a flash sale and memory grows rapidly"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Assume the Next.js server renders stale product prices after an admin update, explain why"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Consider a multi-tenant SaaS app sharing one database schema", "design the tenant isolation"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["You're building a rate limiter across five API pods behind a load balancer"],
    submit: true,
    completePause: false,
  },
  {
    segments: ["Our production checkout service receives duplicate webhook events from Stripe, how would you make it idempotent"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["A long running database migration is blocking incoming writes on our primary table, what would you do"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["The frontend bundle grew to three megabytes after adding charting libraries, how do you shrink it"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Our Kubernetes pods keep restarting with OOMKilled every few hours during batch imports, explain how to debug"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Two engineers edited the same config key at once and overwrote each other, how can you prevent that"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Users report stale dashboard totals right after creating an invoice in the app, what happens in cache"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["We need an audit trail for every permission change across ten internal services, design the storage"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["A background worker crashes halfway through sending five hundred customer emails, how should it recover cleanly"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Suppose you need zero-downtime blue-green deployments for stateful WebSockets?"],
    submit: true,
    completePause: true,
  },
  {
    segments: ["Imagine a CDN caches authenticated API responses by mistake?"],
    submit: true,
    completePause: true,
  },
  // Non-question statements (even long ones without starter or closing request) must stay blocked in questionsOnly
  {
    segments: ["Last quarter my team migrated thirty legacy endpoints from Express to NestJS without incidents"],
    submit: false,
    completePause: false,
  },
  {
    segments: ["We currently run PostgreSQL fourteen on primary and two read replicas in production"],
    submit: false,
    completePause: false,
  },
  {
    segments: ["Our CI pipeline builds Docker images and pushes them to the private registry"],
    submit: false,
    completePause: false,
  },
  {
    segments: ["Yeah that makes complete sense to me"],
    submit: false,
    completePause: false,
  },
];

assert(SCENARIO_CASES.length >= 30, `need >=30 scenario cases, got ${SCENARIO_CASES.length}`);

for (const sc of SCENARIO_CASES) {
  const joined = cleanQuestionTranscript(combineUtteranceParts(sc.segments));
  const dec = shouldAutoSubmit(joined, { mode: "questionsOnly" }, []);
  assert(
    dec.shouldSubmit === sc.submit,
    `scenario "${joined}" submit=${dec.shouldSubmit} want ${sc.submit} (${dec.kind}: ${dec.reason})`
  );
  const pause = resolveSubmitPauseMs(joined, { shortPauseMs: 450, incompletePauseMs: 2500 });
  assert(
    pause === (sc.completePause ? 450 : 2500),
    `pause for "${joined}" = ${pause} want ${sc.completePause ? 450 : 2500}`
  );
}

// Mid-question 1.5s pause simulation: segment 1 incomplete -> 2500ms timer; segment 2 arrives at 1500ms -> timer cancelled/restarted and submits joined utterance
{
  let now = 0;
  let timerId = 0;
  let pending: { id: number; fireAt: number; fn: () => void } | null = null;
  const parts: string[] = [];
  const submitted: string[] = [];
  const gate = new AutoSubmitGate(() => now);

  const schedule = (joined: string) => {
    if (pending) pending = null;
    const wait = resolveSubmitPauseMs(joined, { shortPauseMs: 450, incompletePauseMs: 2500 });
    const id = ++timerId;
    pending = {
      id,
      fireAt: now + wait,
      fn: () => {
        const text = cleanQuestionTranscript(combineUtteranceParts(parts));
        parts.length = 0;
        const d = gate.decide(text, { mode: "questionsOnly" });
        if (d.shouldSubmit) {
          gate.recordSubmit(text);
          submitted.push(text);
        }
      },
    };
  };

  // t=0: first half arrives
  parts.push("Suppose you are designing a notification service");
  const j1 = combineUtteranceParts(parts);
  assert(!looksUtteranceComplete(j1), "first half incomplete");
  schedule(j1);
  assert(pending?.fireAt === 2500, "waits 2500ms for incomplete half");

  // t=1500ms: speaker resumes after 1.5s thinking pause
  now = 1500;
  assert(submitted.length === 0, "did not submit during 1.5s mid-question pause");
  parts.push("how would you handle retries when a provider is down?");
  const j2 = combineUtteranceParts(parts);
  assert(looksUtteranceComplete(j2), "joined utterance now complete");
  schedule(j2);
  assert(pending?.fireAt === 1950, "restarted timer with short 450ms pause after complete question");

  now = 1950;
  if (pending && now >= pending.fireAt) {
    const fn = pending.fn;
    pending = null;
    fn();
  }
  assert(
    submitted.length === 1 &&
      submitted[0] ===
        "Suppose you are designing a notification service how would you handle retries when a provider is down?",
    `expected joined scenario submit, got ${JSON.stringify(submitted)}`
  );
}

// Long ignored statement hint detection
{
  const stmt = "Last quarter my team migrated thirty legacy endpoints from Express to NestJS";
  const dec = shouldAutoSubmit(stmt, { mode: "questionsOnly" }, []);
  assert(isLongIgnoredStatement(stmt, dec), "long ignored statement shows Ask hint");
  const shortStmt = "That sounds good";
  const decShort = shouldAutoSubmit(shortStmt, { mode: "questionsOnly" }, []);
  assert(!isLongIgnoredStatement(shortStmt, decShort), "short statement does not show hint");
}

console.log(`questionDetector.check: ok (${CASES.length} base + ${SCENARIO_CASES.length} scenario cases)`);
