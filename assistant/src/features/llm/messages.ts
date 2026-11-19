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

export interface KbContextHit {
  question: string;
  answer: string;
  topic?: string;
  source?: string;
  score?: number;
  /** Best match is primary reference */
  role?: "best" | "additional";
}

export interface MessageBuildInput {
  question: string;
  context: Array<{ question: string; answer: string; topic?: string; source?: string; score?: number }>;
  personalContext?: PersonalContextSummary | null;
  includePersonalContext?: boolean;
  answerLength?: AnswerLengthMode;
  /** Progressive: enhance existing KB answer instead of cold answer */
  promptMode?: "answer" | "enhance";
}

function lengthRule(mode: AnswerLengthMode): string {
  if (mode === "quick") {
    return "Keep under ~80 tokens. Direct answer first, one short supporting line. Example only if essential.";
  }
  if (mode === "balanced") {
    return "Keep under ~140 tokens. Direct answer, brief explanation, one short example if useful.";
  }
  return "Keep under ~250 tokens. Direct answer, clear explanation, one short example if useful. No fluff.";
}

function personalBlock(
  include: boolean | undefined,
  personal: PersonalContextSummary | null | undefined
): string {
  if (!include || !personal?.text) return "";
  return `\n\nCandidate personal context (local; user opted in):\n${personal.text.slice(0, 4000)}`;
}

function formatContext(context: MessageBuildInput["context"], limit = 5): string {
  return context
    .slice(0, limit)
    .map((c, i) => {
      const meta = [
        c.topic ? `topic=${c.topic}` : "",
        c.source ? `source=${c.source}` : "",
        c.score != null ? `score=${c.score.toFixed(3)}` : "",
        i === 0 ? "PRIMARY" : "ADDITIONAL",
      ]
        .filter(Boolean)
        .join(", ");
      return `[${i + 1}${meta ? ` | ${meta}` : ""}]\nQ: ${c.question}\nA: ${c.answer}`;
    })
    .join("\n\n");
}

export function buildMessages(input: MessageBuildInput) {
  const mode = input.answerLength ?? "quick";
  const limits = ANSWER_LENGTH_LIMITS[mode];
  const personal = personalBlock(input.includePersonalContext, input.personalContext);
  const contextBlock = formatContext(input.context);

  if (input.promptMode === "enhance" && contextBlock) {
    return [
      {
        role: "system",
        content: `You enhance interview answers using knowledge-base records. ${lengthRule(mode)}
Rules:
- Preserve meaning of the PRIMARY KB answer.
- Incorporate useful facts from ADDITIONAL records; synthesize when they complete the answer together.
- Cover missing aspects of the user question.
- Explain clearly; add a short example when useful.
- Concise, interview-ready. No unnecessary repetition.
- Never invent KB citations. Never claim unsupported info came from the KB.
- If context is incomplete, supplement briefly without presenting guesses as verified KB content.
- First sentence must be useful immediately. No introductions or conclusions. Target ${limits.hint}.`,
      },
      {
        role: "user",
        content: `User question:\n${input.question}\n\nKB records (PRIMARY first):\n${contextBlock}${personal}\n\nWrite the enhanced interview answer:`,
      },
    ];
  }

  return [
    {
      role: "system",
      content: `You are an interview coach for spoken answers. ${lengthRule(mode)} First sentence must be useful immediately. No introductions or conclusions. Target ${limits.hint}.`,
    },
    {
      role: "user",
      content: contextBlock
        ? `Context from knowledge base:\n${contextBlock}${personal}\n\nQuestion: ${input.question}`
        : `Question: ${input.question}${personal}`,
    },
  ];
}
