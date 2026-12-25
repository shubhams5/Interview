/**
 * Thin LLM settings helpers for UI (Phase 8 / Phase 2 routing).
 * Streaming/Ask lives in Python — do not reintroduce TS LLM orchestration here.
 */

import { OLLAMA_DEFAULTS } from "./ollama";

export type LlmProviderMode =
  | "openrouter"
  | "ollama"
  | "ollama-then-openrouter"
  | "openrouter-then-ollama"
  | "chain";

/** Compact UI: Auto chain | OpenRouter | Ollama. */
export type LlmProviderChoice = "chain" | "openrouter" | "ollama";

export function openRouterDefaults() {
  const model =
    (import.meta.env.VITE_OPENROUTER_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  const fallback =
    (import.meta.env.VITE_OPENROUTER_FALLBACK_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  return { model, fallback };
}

export function isFallbackMode(mode: LlmProviderMode): boolean {
  return mode === "openrouter-then-ollama" || mode === "ollama-then-openrouter";
}

export function toProviderChoice(mode: LlmProviderMode): LlmProviderChoice {
  if (mode === "chain") return "chain";
  if (mode === "ollama" || mode === "ollama-then-openrouter") return "ollama";
  return "openrouter";
}

/** Preference label — never claim actual response provider. */
export function preferenceLabel(mode: LlmProviderMode): string {
  switch (mode) {
    case "chain":
      return "Auto chain";
    case "ollama":
      return "Ollama";
    case "openrouter-then-ollama":
      return "OpenRouter (fallback Ollama)";
    case "ollama-then-openrouter":
      return "Ollama (fallback OpenRouter)";
    case "openrouter":
    default:
      return "OpenRouter";
  }
}

export function describeActiveLlm(input: {
  mode: LlmProviderMode;
  primaryModel?: string;
  ollamaModel?: string;
}): {
  choice: LlmProviderChoice;
  providerLabel: string;
  preferenceLabel: string;
  model: string;
  allowsFallback: boolean;
} {
  const choice = toProviderChoice(input.mode);
  const allowsFallback = isFallbackMode(input.mode) || input.mode === "chain";
  const pref = preferenceLabel(input.mode);
  if (choice === "ollama") {
    return {
      choice,
      providerLabel: pref,
      preferenceLabel: pref,
      model: input.ollamaModel?.trim() || OLLAMA_DEFAULTS.model,
      allowsFallback,
    };
  }
  if (choice === "chain") {
    return {
      choice,
      providerLabel: pref,
      preferenceLabel: pref,
      model: "Groq→Gemini→OpenRouter→Ollama",
      allowsFallback: true,
    };
  }
  return {
    choice,
    providerLabel: pref,
    preferenceLabel: pref,
    model: input.primaryModel?.trim() || openRouterDefaults().model,
    allowsFallback,
  };
}

/** Actual provider from response metadata (authoritative). */
export function formatActualProvider(input: {
  llmProvider?: string | null;
  usedFallback?: boolean | null;
  preferredMode?: string | null;
}): string {
  const actual = (input.llmProvider || "").trim();
  if (!actual) return "";
  const nice =
    actual === "openrouter"
      ? "OpenRouter"
      : actual === "ollama"
        ? "Ollama"
        : actual;
  if (input.usedFallback) {
    return `${nice} (fallback)`;
  }
  return nice;
}

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-20b";

export const RETIRED_GROQ_MODELS = new Set([
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
]);

export function isRetiredGroqModel(model: string): boolean {
  return RETIRED_GROQ_MODELS.has((model || "").trim());
}

export function isGroqGptOssModel(model: string): boolean {
  return (model || "").trim().toLowerCase().includes("gpt-oss");
}

export const FAST_MODEL_SUGGESTIONS: Record<
  "groq" | "gemini" | "openrouter" | "ollama",
  readonly string[]
> = {
  groq: ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.6-27b"],
  gemini: ["gemini-4-neon", "gemini-2.5-flash"],
  openrouter: [
    "openai/gpt-4o-mini",
    "openrouter/free",
    "meta-llama/llama-3.1-8b-instruct:free",
  ],
  ollama: ["qwen2.5:3b", "llama3.2:3b", "qwen2.5:7b-instruct"],
};

const REASONING_MODEL_RE =
  /(?:^|[/_-])(?:o1|o3|o4|r1)(?:$|[/_-])|gpt-oss|qwq|reasoning|-thinking/i;

export function isReasoningModelName(model: string): boolean {
  const m = (model || "").trim();
  if (!m) return false;
  return REASONING_MODEL_RE.test(m);
}

export const SLOW_TTFT_MS = 2000;
export const SLOW_TTFT_STREAK = 3;

export function nextSlowTtftStreak(
  prevStreak: number,
  ttftMs: number | null | undefined,
  usedLlm: boolean
): number {
  if (!usedLlm || ttftMs == null || !Number.isFinite(ttftMs)) return prevStreak;
  return ttftMs > SLOW_TTFT_MS ? prevStreak + 1 : 0;
}
