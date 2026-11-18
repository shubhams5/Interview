import type { PersonalContextSummary } from "../context/types";

export type AnswerLengthMode = "quick" | "balanced" | "detailed";

export const ANSWER_LENGTH_LIMITS: Record<
  AnswerLengthMode,
  { maxTokens: number; label: string; hint: string }
> = {
  quick: { maxTokens: 80, label: "Quick", hint: "~50–80 tokens" },
  balanced: { maxTokens: 140, label: "Balanced", hint: "~100–140 tokens" },
  detailed: { maxTokens: 250, label: "Detailed", hint: "~180–250 tokens" },
};

export interface MessageBuildInput {
  question: string;
  context: Array<{ question: string; answer: string }>;
  personalContext?: PersonalContextSummary | null;
  includePersonalContext?: boolean;
  answerLength?: AnswerLengthMode;
}

export function buildMessages(input: MessageBuildInput) {
  const mode = input.answerLength ?? "quick";
  const limits = ANSWER_LENGTH_LIMITS[mode];
  const contextBlock = input.context
    .slice(0, 3)
    .map((c, i) => `[${i + 1}] Q: ${c.question}\nA: ${c.answer}`)
    .join("\n\n");

  let personal = "";
  if (input.includePersonalContext && input.personalContext?.text) {
    personal = `\n\nCandidate personal context (local; user opted in):\n${input.personalContext.text.slice(0, 4000)}`;
  }

  const lengthRule =
    mode === "quick"
      ? "Keep under ~80 tokens. Direct answer first, one short supporting line. Example only if essential."
      : mode === "balanced"
        ? "Keep under ~140 tokens. Direct answer, brief explanation, one short example if useful."
        : "Keep under ~250 tokens. Direct answer, clear explanation, one short example if useful. No fluff.";

  return [
    {
      role: "system",
      content: `You are an interview coach for spoken answers. ${lengthRule} First sentence must be useful immediately. No introductions or conclusions. Target ${limits.hint}.`,
    },
    {
      role: "user",
      content: contextBlock
        ? `Context from knowledge base:\n${contextBlock}${personal}\n\nQuestion: ${input.question}`
        : `Question: ${input.question}${personal}`,
    },
  ];
}
