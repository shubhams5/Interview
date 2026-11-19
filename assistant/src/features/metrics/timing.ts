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
  llmProvider?: string;
  llmModel?: string;
  llmTokPerSec?: number | null;
  llmFallback?: boolean;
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
  if (t.llmProvider) parts.push(t.llmProvider);
  if (t.llmModel) parts.push(t.llmModel);
  if (t.llmFallback) parts.push("fallback");
  if (t.llmTtftMs != null) parts.push(`ttft ${Math.round(t.llmTtftMs)}ms`);
  if (t.llmTotalMs != null) parts.push(`llm ${Math.round(t.llmTotalMs)}ms`);
  if (t.llmTokPerSec != null) parts.push(`~${t.llmTokPerSec.toFixed(1)} tok/s`);
  return parts.join(" · ");
}
