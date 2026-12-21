/** Answer-length presets and auto budget selection for Settings UI and pipeline. */

import { classifyUtterance } from "../session/questionDetector";

export type ResolvedAnswerLengthMode = "quick" | "balanced" | "detailed";
export type AnswerLengthMode = "auto" | ResolvedAnswerLengthMode;

export const ANSWER_LENGTH_LIMITS: Record<
  AnswerLengthMode,
  { maxTokens: number; label: string; hint: string }
> = {
  auto: {
    maxTokens: 520,
    label: "Auto",
    hint: "Quick for definitions, Balanced/Detailed for scenarios",
  },
  quick: { maxTokens: 280, label: "Quick", hint: "~150–250 tokens" },
  balanced: { maxTokens: 520, label: "Balanced", hint: "~300–450 tokens" },
  detailed: { maxTokens: 800, label: "Detailed", hint: "~500–800 tokens" },
};

const SCENARIO_OR_DESIGN_RE =
  /\b(suppose|imagine|let's say|lets say|say you|assume|consider|you are building|you're building|you have|in a system|in your project|given that|design|architect|architecture|trade-?offs?|scale|scaling|troubleshoot|debug|outage|bottleneck|oomkilled|latency|failover|end-to-end|how would you|what would you do)\b/i;

export function resolveEffectiveAnswerLength(
  mode: AnswerLengthMode | undefined,
  question: string
): { resolvedMode: ResolvedAnswerLengthMode; maxTokens: number } {
  const effective: AnswerLengthMode = mode ?? "auto";
  if (effective !== "auto") {
    return {
      resolvedMode: effective,
      maxTokens: ANSWER_LENGTH_LIMITS[effective].maxTokens,
    };
  }

  const trimmed = question.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const cls = classifyUtterance(trimmed);
  const isScenarioOrDesign =
    SCENARIO_OR_DESIGN_RE.test(trimmed) || cls.reason === "scenario starter";

  let resolvedMode: ResolvedAnswerLengthMode;
  if (wordCount >= 28 || (isScenarioOrDesign && wordCount >= 18)) {
    resolvedMode = "detailed";
  } else if (isScenarioOrDesign || wordCount >= 14) {
    resolvedMode = "balanced";
  } else {
    resolvedMode = "quick";
  }

  return {
    resolvedMode,
    maxTokens: ANSWER_LENGTH_LIMITS[resolvedMode].maxTokens,
  };
}
