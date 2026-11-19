/** Answer-length presets for Settings UI (limits enforced in Python). */

export type AnswerLengthMode = "quick" | "balanced" | "detailed";

export const ANSWER_LENGTH_LIMITS: Record<
  AnswerLengthMode,
  { maxTokens: number; label: string; hint: string }
> = {
  quick: { maxTokens: 80, label: "Quick", hint: "~50–80 tokens" },
  balanced: { maxTokens: 140, label: "Balanced", hint: "~100–140 tokens" },
  detailed: { maxTokens: 250, label: "Detailed", hint: "~180–250 tokens" },
};
