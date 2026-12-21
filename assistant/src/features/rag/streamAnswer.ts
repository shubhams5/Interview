/**
 * Pure helpers for /assistant/stream event handling (no fetch / React).
 * App + lifecycle checks drive these with mocked events.
 */

export type StreamMetaEvent = {
  event: "meta";
  answer?: string;
  use_llm?: boolean;
  answer_type?: string;
  decision?: string;
  token_budget?: number;
  answer_length_resolved?: string;
  sources?: SidecarStreamSource[];
  diagnostics?: {
    retrieval_ms?: number;
    rerank_ms?: number;
    original?: string;
    normalized_transcript?: string;
  };
  request_id?: string;
  latency?: Record<string, unknown>;
};

export type StreamTokenEvent = { event: "token"; token?: string };

export type StreamDoneEvent = {
  event: "done";
  answer_type?: string;
  request_id?: string;
  latency?: Record<string, unknown>;
  llm_provider?: string;
  llm_model?: string;
  used_fallback?: boolean;
  llm_preferred_mode?: string;
  llm_primary_ms?: number;
  llm_fallback_ms?: number;
};

export type StreamErrorEvent = {
  event: "error";
  error?: string;
  partial?: boolean;
  fallback_answer?: string;
  request_id?: string;
  latency?: Record<string, unknown>;
  llm_provider?: string;
  llm_model?: string;
  used_fallback?: boolean;
  llm_primary_ms?: number;
  llm_fallback_ms?: number;
};

export type AssistantStreamEvent =
  | StreamMetaEvent
  | StreamTokenEvent
  | StreamDoneEvent
  | StreamErrorEvent
  | { event: string; [k: string]: unknown };

export type SidecarStreamSource = {
  id: string;
  question: string;
  answer: string;
  topic: string;
  score: number;
  role?: string;
  reason?: string;
};

export type StreamAccum = {
  text: string;
  gotToken: boolean;
  aborted: boolean;
  /** Exact KB (or meta draft) shown before tokens */
  kbImmediate: boolean;
  answerType?: string;
  useLlm?: boolean;
  tokenBudget?: number;
  answerLengthResolved?: string;
  sources: SidecarStreamSource[];
  requestId?: string;
  latency?: Record<string, unknown>;
  retrievalMs?: number;
  rawTranscript?: string;
  interpretedQuestion?: string;
  llmProvider?: string;
  llmModel?: string;
  llmUsedFallback?: boolean;
  llmPreferredMode?: string;
  llmPrimaryMs?: number;
  llmFallbackMs?: number;
  error?: string;
  /** Stream died after tokens — keep text, do not append second answer */
  interrupted: boolean;
  /** Fail before first token — caller should fall back to /ask once */
  fallbackToAsk: boolean;
  done: boolean;
};

export function createStreamAccum(): StreamAccum {
  return {
    text: "",
    gotToken: false,
    aborted: false,
    kbImmediate: false,
    sources: [],
    interrupted: false,
    fallbackToAsk: false,
    done: false,
  };
}

export function reduceStreamEvent(acc: StreamAccum, ev: AssistantStreamEvent): StreamAccum {
  if (acc.aborted || acc.done) return acc;
  const kind = ev.event;

  if (kind === "meta") {
    const meta = ev as StreamMetaEvent;
    const kb = (meta.answer || "").trim();
    const next: StreamAccum = {
      ...acc,
      answerType: meta.answer_type || acc.answerType,
      useLlm: meta.use_llm,
      tokenBudget: typeof meta.token_budget === "number" ? meta.token_budget : acc.tokenBudget,
      answerLengthResolved: meta.answer_length_resolved || acc.answerLengthResolved,
      sources: Array.isArray(meta.sources) ? meta.sources : acc.sources,
      requestId: meta.request_id || acc.requestId,
      latency: meta.latency || acc.latency,
      retrievalMs: meta.diagnostics?.retrieval_ms ?? acc.retrievalMs,
      rawTranscript: meta.diagnostics?.original ?? acc.rawTranscript,
      interpretedQuestion:
        meta.diagnostics?.normalized_transcript ?? acc.interpretedQuestion,
    };
    if (kb && !meta.use_llm) {
      return { ...next, text: kb, kbImmediate: true };
    }
    if (kb && meta.use_llm && !acc.gotToken) {
      // Hybrid draft if BE ever sends it — show immediately, tokens may replace/extend
      return { ...next, text: kb, kbImmediate: true };
    }
    return next;
  }

  if (kind === "token") {
    const tok = String((ev as StreamTokenEvent).token || "");
    if (!tok) return acc;
    // Hybrid draft in meta (rare): first token replaces draft. Else append.
    const nextText =
      acc.kbImmediate && acc.useLlm && !acc.gotToken ? tok : acc.text + tok;
    return {
      ...acc,
      text: nextText,
      gotToken: true,
    };
  }

  if (kind === "done") {
    const done = ev as StreamDoneEvent;
    return {
      ...acc,
      done: true,
      answerType: done.answer_type || acc.answerType,
      requestId: done.request_id || acc.requestId,
      latency: done.latency || acc.latency,
      llmProvider: done.llm_provider || acc.llmProvider,
      llmModel: done.llm_model || acc.llmModel,
      llmUsedFallback: done.used_fallback ?? acc.llmUsedFallback,
      llmPreferredMode: done.llm_preferred_mode || acc.llmPreferredMode,
      llmPrimaryMs: done.llm_primary_ms ?? acc.llmPrimaryMs,
      llmFallbackMs: done.llm_fallback_ms ?? acc.llmFallbackMs,
    };
  }

  if (kind === "error") {
    const err = ev as StreamErrorEvent;
    const msg = err.error || "Stream error";
    if (acc.gotToken || err.partial) {
      return {
        ...acc,
        done: true,
        interrupted: true,
        error: msg,
        requestId: err.request_id || acc.requestId,
        latency: err.latency || acc.latency,
        llmProvider: err.llm_provider || acc.llmProvider,
        llmModel: err.llm_model || acc.llmModel,
      };
    }
    const fb = (err.fallback_answer || "").trim();
    if (fb) {
      return {
        ...acc,
        done: true,
        text: fb,
        kbImmediate: true,
        error: undefined,
        answerType: acc.answerType || "kb_grounded",
      };
    }
    return {
      ...acc,
      done: true,
      fallbackToAsk: true,
      error: msg,
      requestId: err.request_id || acc.requestId,
      latency: err.latency || acc.latency,
    };
  }

  return acc;
}

/** Mark aborted — ignore further events. */
export function markStreamAborted(acc: StreamAccum): StreamAccum {
  return { ...acc, aborted: true, done: true };
}

export function sessionModeFromAnswerType(
  answerType?: string
): "kb" | "ai-enhanced" | "llm" {
  if (answerType === "kb_grounded") return "kb";
  if (answerType === "hybrid") return "ai-enhanced";
  return "llm";
}
