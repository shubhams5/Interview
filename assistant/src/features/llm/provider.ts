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
