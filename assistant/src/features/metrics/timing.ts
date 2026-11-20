export interface PipelineTimings {
  /** STT provider finalizeStop wall time */
  sttFinalizeMs?: number;
  /** Debounce / pause before auto-submit (silence path) */
  pauseMs?: number;
  /** Legacy alias: stt + pause combined when not split */
  speechFinalizeMs?: number;
  retrievalMs?: number;
  cachedAnswerMs?: number;
  llmTtftMs?: number | null;
  llmTotalMs?: number;
  /** Authoritative winning provider from backend response */
  llmProvider?: string;
  llmModel?: string;
  llmTokPerSec?: number | null;
  llmFallback?: boolean;
  /** User/settings preference mode sent on the request */
  llmPreferredMode?: string;
  llmPrimaryMs?: number;
  llmFallbackMs?: number;
}

export function nowMs(): number {
  return performance.now();
}

export function formatTimings(t: PipelineTimings): string {
  const parts: string[] = [];
  if (t.sttFinalizeMs != null) parts.push(`stt ${Math.round(t.sttFinalizeMs)}ms`);
  if (t.pauseMs != null) parts.push(`pause ${Math.round(t.pauseMs)}ms`);
  if (t.speechFinalizeMs != null && t.sttFinalizeMs == null) {
    parts.push(`speech ${Math.round(t.speechFinalizeMs)}ms`);
  }
  if (t.retrievalMs != null) parts.push(`retrieve ${Math.round(t.retrievalMs)}ms`);
  if (t.cachedAnswerMs != null) parts.push(`kb ${Math.round(t.cachedAnswerMs)}ms`);

  // Preference vs actual — never label Ollama answer as OpenRouter
  if (t.llmPreferredMode) {
    const pref =
      t.llmPreferredMode === "openrouter"
        ? "pref OpenRouter"
        : t.llmPreferredMode === "ollama"
          ? "pref Ollama"
          : t.llmPreferredMode === "openrouter-then-ollama"
            ? "pref OpenRouter→Ollama"
            : t.llmPreferredMode === "ollama-then-openrouter"
              ? "pref Ollama→OpenRouter"
              : `pref ${t.llmPreferredMode}`;
    parts.push(pref);
  }
  if (t.llmProvider) {
    const actual =
      t.llmProvider === "openrouter"
        ? "OpenRouter"
        : t.llmProvider === "ollama"
          ? "Ollama"
          : t.llmProvider;
    parts.push(t.llmFallback ? `${actual} (fallback)` : actual);
  }
  if (t.llmModel) parts.push(t.llmModel);
  if (t.llmPrimaryMs != null) parts.push(`primary ${Math.round(t.llmPrimaryMs)}ms`);
  if (t.llmFallback && t.llmFallbackMs != null && t.llmFallbackMs > 0) {
    parts.push(`fallback ${Math.round(t.llmFallbackMs)}ms`);
  }
  if (t.llmTtftMs != null) parts.push(`ttft ${Math.round(t.llmTtftMs)}ms`);
  if (t.llmTotalMs != null) parts.push(`llm ${Math.round(t.llmTotalMs)}ms`);
  if (t.llmTokPerSec != null) parts.push(`~${t.llmTokPerSec.toFixed(1)} tok/s`);
  return parts.join(" · ");
}
