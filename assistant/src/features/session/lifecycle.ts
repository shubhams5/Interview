/**
 * Pure session/question lifecycle — keep transcript, question, answer separate.
 * No React. Testable.
 */

export type ProcessStatus =
  | "idle"
  | "listening"
  | "finalizing"
  | "searching"
  | "streaming"
  | "complete"
  | "error";

export interface SessionState {
  /** Live interim text (never overwrites submitted question) */
  livePartial: string;
  /** Growing session log of committed utterances */
  sessionTranscript: string;
  /** Last committed utterance (candidate for submit) */
  finalizedUtterance: string;
  /** Question currently tied to answer pipeline */
  submittedQuestion: string;
  /** Raw STT transcript and backend-normalized form when different */
  rawTranscript?: string;
  interpretedQuestion?: string;
  previousQuestion: string;
  answer: string;
  status: ProcessStatus;
  error?: string;
  mode?: "fast-path" | "llm" | "kb" | "kb-enhancing" | "ai-enhanced";
  /** Subtle UI: KB shown while LLM enhance runs */
  enhancing?: boolean;
  enhanceError?: string;
  timingsLabel?: string;
  /** Stream died after tokens — keep partial, do not append second answer */
  interrupted?: boolean;
  /** Actual provider/model and first-token latency from response metadata */
  llmProvider?: string;
  llmModel?: string;
  ttftMs?: number;
  /** Effective token budget used for this answer */
  tokenBudget?: number;
  answerLengthResolved?: string;
  /** Bumps on each new pipeline start */
  requestId: number;
  /** Bumps on Clear — reject stale async writes */
  clearEpoch: number;
}

export function createSession(): SessionState {
  return {
    livePartial: "",
    sessionTranscript: "",
    finalizedUtterance: "",
    submittedQuestion: "",
    previousQuestion: "",
    answer: "",
    status: "idle",
    requestId: 0,
    clearEpoch: 0,
  };
}

/** Start a new listen turn — keep question/answer; reset live utterance. */
export function applyBeginListen(state: SessionState): SessionState {
  return {
    ...state,
    livePartial: "",
    finalizedUtterance: "",
    status: state.status === "searching" || state.status === "streaming" ? state.status : "listening",
    error: undefined,
  };
}

export function applyFinalizing(state: SessionState): SessionState {
  return { ...state, status: "finalizing", error: undefined };
}

/** Partial never touches submittedQuestion / answer. */
export function applyPartial(state: SessionState, text: string): SessionState {
  return { ...state, livePartial: text };
}

/**
 * Join ordered STT segments. Drop adjacent exact duplicates; keep legitimate repeats.
 * Prefer longer supersets over prefixes.
 */
export function combineUtteranceParts(parts: string[]): string {
  const out: string[] = [];
  for (const raw of parts) {
    const t = raw.replace(/\[(?:mic|system)\]\s*/gi, " ").trim();
    if (!t) continue;
    const last = out[out.length - 1];
    if (!last) {
      out.push(t);
      continue;
    }
    if (normalize(last) === normalize(t)) continue;
    if (t.startsWith(last) && t.length > last.length) {
      out[out.length - 1] = t;
      continue;
    }
    if (last.startsWith(t)) continue;
    out.push(t);
  }
  return out.join(" ").trim();
}

export function combineFinalizedUtterances(
  parts: string[],
  providerFinal: string,
  livePartial: string
): string {
  return providerFinal.trim()
    ? combineUtteranceParts([providerFinal])
    : combineUtteranceParts([...parts, livePartial]);
}

/** Manual Ask priority: edited draft → finalized → live. */
export function resolveManualQuestion(
  draft: string,
  finalized: string,
  live: string
): string {
  return draft.trim() || finalized.trim() || live.trim();
}

/**
 * Commit a finalized utterance into session transcript.
 * Does not auto-submit — caller decides via shouldSubmitUtterance + beginSubmit.
 */
export function applyFinalUtterance(state: SessionState, utterance: string): SessionState {
  const u = utterance.trim();
  if (!u) return { ...state, livePartial: "" };
  const sessionTranscript = state.sessionTranscript
    ? `${state.sessionTranscript} ${u}`.trim()
    : u;
  return {
    ...state,
    livePartial: "",
    finalizedUtterance: u,
    sessionTranscript,
  };
}

/** Heuristic: submit if looks like a question or is long enough and different from last submit. */
export function shouldSubmitUtterance(
  utterance: string,
  lastSubmitted: string,
  opts: { minChars?: number } = {}
): boolean {
  const u = utterance.trim();
  const minChars = opts.minChars ?? 8;
  if (u.length < minChars) return false;
  if (normalize(u) === normalize(lastSubmitted)) return false;
  // Prefer interrogatives / interview cues; still allow imperative explain prompts
  if (/[?]/.test(u)) return true;
  if (/^(what|why|how|when|where|who|which|explain|describe|tell|walk|compare|difference)\b/i.test(u)) {
    return true;
  }
  // Multi-word statement after pause — allow (user can Clear if wrong)
  return u.split(/\s+/).length >= 4;
}

export function beginSubmit(state: SessionState, question: string): SessionState {
  const q = question.trim();
  return {
    ...state,
    previousQuestion: state.submittedQuestion || state.previousQuestion,
    submittedQuestion: q,
    rawTranscript: undefined,
    interpretedQuestion: undefined,
    livePartial: state.livePartial, // keep live mic text
    answer: "",
    status: "searching",
    error: undefined,
    mode: undefined,
    enhancing: false,
    enhanceError: undefined,
    timingsLabel: undefined,
    interrupted: false,
    llmProvider: undefined,
    llmModel: undefined,
    ttftMs: undefined,
    tokenBudget: undefined,
    answerLengthResolved: undefined,
    requestId: state.requestId + 1,
  };
}

export function applyStreaming(
  state: SessionState,
  requestId: number,
  clearEpoch: number,
  answer: string,
  extra?: Partial<SessionState>
): SessionState {
  if (requestId !== state.requestId || clearEpoch !== state.clearEpoch) return state;
  return { ...state, status: "streaming", answer, mode: "llm", ...extra };
}

export function applyComplete(
  state: SessionState,
  requestId: number,
  clearEpoch: number,
  patch: Partial<SessionState>
): SessionState {
  if (requestId !== state.requestId || clearEpoch !== state.clearEpoch) return state;
  return { ...state, status: "complete", ...patch };
}

export function applyError(
  state: SessionState,
  requestId: number,
  clearEpoch: number,
  patch: Partial<SessionState>
): SessionState {
  if (requestId !== state.requestId || clearEpoch !== state.clearEpoch) return state;
  return { ...state, ...patch };
}

/**
 * Mid-stream failure after tokens: keep partial answer, mark interrupted.
 * Never append a second answer here — caller must not fall back to /ask.
 */
export function applyInterrupted(
  state: SessionState,
  requestId: number,
  clearEpoch: number,
  patch: Partial<SessionState> = {}
): SessionState {
  if (requestId !== state.requestId || clearEpoch !== state.clearEpoch) return state;
  return {
    ...state,
    status: "complete",
    enhancing: false,
    ...patch,
    interrupted: true,
    enhanceError: patch.enhanceError ?? state.enhanceError ?? "Answer interrupted",
  };
}

/**
 * Clear UI content. Keeps listening flag to caller.
 * Cancels conceptually via clearEpoch bump — caller must abort network.
 */
export function applyClear(state: SessionState): SessionState {
  return {
    ...createSession(),
    clearEpoch: state.clearEpoch + 1,
    requestId: state.requestId + 1,
    status: "idle",
  };
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[?.!,;:]+$/g, "").replace(/\s+/g, " ").trim();
}

/** Display helper — never show Waiting if we still have an answer. */
export function answerDisplayText(state: SessionState, listening: boolean): string {
  if (state.status === "finalizing" && !state.answer) return "Finalizing transcript…";
  if (state.status === "searching" && !state.answer) return "Searching knowledge base…";
  if (state.answer) return state.answer;
  if (state.status === "streaming") return "…";
  if (listening) return "Listening…";
  return "Waiting for a question…";
}

export function answerSourceLabel(state: SessionState): string | null {
  const parts: string[] = [];
  if (state.llmProvider) parts.push(state.llmProvider);
  if (state.llmModel) parts.push(state.llmModel);
  if (state.ttftMs != null && Number.isFinite(state.ttftMs)) {
    parts.push(`${Math.round(state.ttftMs)}ms`);
  }
  const providerBit = parts.join(" · ");
  if (state.interrupted) {
    const base =
      state.mode === "kb" || state.mode === "fast-path"
        ? "KB Grounded"
        : state.mode === "ai-enhanced"
          ? "Hybrid (KB + LLM)"
          : "LLM Generated";
    return providerBit ? `${base} (interrupted · ${providerBit})` : `${base} (interrupted)`;
  }
  if (state.mode === "kb" || state.mode === "kb-enhancing") return "KB Grounded";
  if (state.mode === "ai-enhanced") {
    return providerBit ? `Hybrid (KB + LLM) · ${providerBit}` : "Hybrid (KB + LLM)";
  }
  if (state.mode === "fast-path") return "KB Grounded";
  if (state.mode === "llm") {
    return providerBit ? `LLM Generated · ${providerBit}` : "LLM Generated";
  }
  return null;
}
