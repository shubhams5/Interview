/** Answer-length presets for Settings UI (limits enforced in Python). */

export type AnswerLengthMode = "quick" | "balanced" | "detailed";

export const ANSWER_LENGTH_LIMITS: Record<
  AnswerLengthMode,
  { maxTokens: number; label: string; hint: string }
> = {
  quick: { maxTokens: 280, label: "Quick", hint: "~150–250 tokens" },
  balanced: { maxTokens: 520, label: "Balanced", hint: "~300–450 tokens" },
  detailed: { maxTokens: 800, label: "Detailed", hint: "~500–800 tokens" },
};
