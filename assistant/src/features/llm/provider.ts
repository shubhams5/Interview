/**
 * Thin LLM settings helpers for UI (Phase 8).
 * Streaming/Ask lives in Python — do not reintroduce TS LLM orchestration here.
 */

import { OLLAMA_DEFAULTS } from "./ollama";

export type LlmProviderMode =
  | "openrouter"
  | "ollama"
  | "ollama-then-openrouter"
  | "openrouter-then-ollama";

/** Compact UI: OpenRouter | Ollama only. */
export type LlmProviderChoice = "openrouter" | "ollama";

export function openRouterDefaults() {
  const model =
    (import.meta.env.VITE_OPENROUTER_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  const fallback =
    (import.meta.env.VITE_OPENROUTER_FALLBACK_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  return { model, fallback };
}

export function toProviderChoice(mode: LlmProviderMode): LlmProviderChoice {
  if (mode === "ollama" || mode === "ollama-then-openrouter") return "ollama";
  return "openrouter";
}

export function describeActiveLlm(input: {
  mode: LlmProviderMode;
  primaryModel?: string;
  ollamaModel?: string;
}): { choice: LlmProviderChoice; providerLabel: string; model: string } {
  const choice = toProviderChoice(input.mode);
  if (choice === "ollama") {
    return {
      choice,
      providerLabel: "Ollama",
      model: input.ollamaModel?.trim() || OLLAMA_DEFAULTS.model,
    };
  }
  return {
    choice,
    providerLabel: "OpenRouter",
    model: input.primaryModel?.trim() || openRouterDefaults().model,
  };
}
