import assert from "node:assert/strict";
import { ANSWER_LENGTH_LIMITS, resolveEffectiveAnswerLength } from "./messages";

// Short definition under auto -> quick (280)
{
  const r = resolveEffectiveAnswerLength("auto", "What is a closure?");
  assert.equal(r.resolvedMode, "quick");
  assert.equal(r.maxTokens, ANSWER_LENGTH_LIMITS.quick.maxTokens);
}

// Medium scenario under auto -> balanced (520)
{
  const r = resolveEffectiveAnswerLength(
    "auto",
    "Suppose a Redis cache misses under load, how do you prevent stampedes?"
  );
  assert.equal(r.resolvedMode, "balanced");
  assert.equal(r.maxTokens, ANSWER_LENGTH_LIMITS.balanced.maxTokens);
}

// Long scenario/design under auto -> detailed (800)
{
  const r = resolveEffectiveAnswerLength(
    "auto",
    "Suppose you are building a multi-region notification service that handles retries, dead-letter queues, and idempotency across Kafka consumers; how would you design it?"
  );
  assert.equal(r.resolvedMode, "detailed");
  assert.equal(r.maxTokens, ANSWER_LENGTH_LIMITS.detailed.maxTokens);
}

// Manual overrides always win
assert.equal(resolveEffectiveAnswerLength("quick", "Suppose you design a system...").resolvedMode, "quick");
assert.equal(resolveEffectiveAnswerLength("balanced", "What is X?").resolvedMode, "balanced");
assert.equal(resolveEffectiveAnswerLength("detailed", "What is X?").resolvedMode, "detailed");

// 200-word question stays intact and resolves to detailed under auto
const words200 = Array.from({ length: 200 }, (_, i) => `term${i + 1}`).join(" ");
const q200 = `Suppose you are designing a distributed platform: ${words200} how would you scale it?`;
assert.ok(q200.split(/\s+/).length >= 200);
const r200 = resolveEffectiveAnswerLength("auto", q200);
assert.equal(r200.resolvedMode, "detailed");
assert.equal(r200.maxTokens, 800);

console.log("messages.check: ok");
