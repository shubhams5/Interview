/**
 * Pure question / explain detection for auto-submit gating.
 * No React / network. Injectable clock for tests.
 */

export type QuestionTriggerMode = "questionsOnly" | "everyUtterance" | "manual";

export type DetectKind =
  | "question"
  | "explain"
  | "statement"
  | "filler"
  | "fragment"
  | "duplicate"
  | "cooldown"
  | "manual"
  | "empty";

export type DetectResult = {
  shouldSubmit: boolean;
  kind: DetectKind;
  reason: string;
  normalized: string;
};

const QUESTION_WORDS =
  /^(what|why|how|when|where|which|who|whom|whose|can|could|would|should|do|does|did|is|are|am|was|were|will|have|has|had|may|might)\b/i;

const EXPLAIN_PROMPTS =
  /^(explain|describe|tell me about|tell me|walk me through|walk through|compare|difference between|differences between|give me an overview|overview of|define|definition of)\b/i;

const FILLER =
  /^(okay|ok|okey|right|yeah|yep|yup|uh|um|hmm|huh|thanks|thank you|sure|got it|alright|all right|mm+hm+|mhm|cool|nice|great|perfect|understood|i see|yes|no|nah|nope)\.?$/i;

/** Dedupe window for identical normalized questions (ms). */
export const DEDUPE_WINDOW_MS = 20_000;
/** Default cooldown between automatic submissions (ms). */
export const DEFAULT_SUBMIT_COOLDOWN_MS = 3_000;
/** Ignore very short fragments under questionsOnly / everyUtterance. */
export const MIN_UTTERANCE_CHARS = 8;

export function cleanQuestionTranscript(text: string): string {
  let s = text
    .replace(/\[(?:mic|system)\]\s*/gi, " ")
    .replace(/^\s*(?:next\s+question\s+is\s*)+/i, "");
  for (let i = 0; i < 3; i += 1) {
    const next = s.replace(
      /^\s*(?:(?:question|q)\s*\d+\s*[:.)-]\s*|\d+[.)]\s+|[•*-]\s+)/i,
      ""
    );
    if (next === s) break;
    s = next;
  }
  return s.replace(/\s+/g, " ").trim();
}

export function normalizeUtterance(s: string): string {
  return s
    .toLowerCase()
    .replace(/[?.!,;:]+$/g, "")
    .replace(/[^\w\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyUtterance(raw: string): DetectResult {
  const trimmed = raw.trim();
  const normalized = normalizeUtterance(trimmed);
  if (!trimmed || !normalized) {
    return { shouldSubmit: false, kind: "empty", reason: "empty", normalized };
  }
  if (FILLER.test(trimmed) || FILLER.test(normalized)) {
    return { shouldSubmit: false, kind: "filler", reason: "filler", normalized };
  }
  if (trimmed.length < MIN_UTTERANCE_CHARS || normalized.split(" ").length < 2) {
    return {
      shouldSubmit: false,
      kind: "fragment",
      reason: "too short / fragment",
      normalized,
    };
  }
  if (/[?]/.test(trimmed) || QUESTION_WORDS.test(normalized)) {
    return { shouldSubmit: true, kind: "question", reason: "question form", normalized };
  }
  if (EXPLAIN_PROMPTS.test(normalized)) {
    return { shouldSubmit: true, kind: "explain", reason: "explain prompt", normalized };
  }
  return {
    shouldSubmit: false,
    kind: "statement",
    reason: "statement / not a question",
    normalized,
  };
}

export type SubmitGateOpts = {
  mode: QuestionTriggerMode;
  /** Cooldown between auto-submits (ms). Default 3000. */
  cooldownMs?: number;
  /** Identical normalized question window (ms). Default 20000. */
  dedupeWindowMs?: number;
  now?: () => number;
};

/**
 * Decide whether to auto-submit a finalized utterance.
 * Manual mode never auto-submits. everyUtterance keeps legacy multi-word heuristic
 * but still applies filler / fragment / dedupe / cooldown.
 */
export function shouldAutoSubmit(
  utterance: string,
  opts: SubmitGateOpts,
  recent: { normalized: string; at: number }[]
): DetectResult {
  const mode = opts.mode;
  const now = opts.now?.() ?? Date.now();
  const cooldownMs = opts.cooldownMs ?? DEFAULT_SUBMIT_COOLDOWN_MS;
  const dedupeWindowMs = opts.dedupeWindowMs ?? DEDUPE_WINDOW_MS;

  if (mode === "manual") {
    const base = classifyUtterance(utterance);
    return {
      ...base,
      shouldSubmit: false,
      kind: "manual",
      reason: "manual mode — Ask button only",
    };
  }

  const base = classifyUtterance(utterance);
  if (base.kind === "empty" || base.kind === "filler" || base.kind === "fragment") {
    return { ...base, shouldSubmit: false };
  }

  if (mode === "questionsOnly" && !base.shouldSubmit) {
    return base;
  }

  // everyUtterance: allow statements that are long enough (legacy shouldSubmitUtterance)
  if (mode === "everyUtterance" && !base.shouldSubmit) {
    const words = base.normalized.split(/\s+/).filter(Boolean);
    if (words.length < 4) {
      return {
        ...base,
        shouldSubmit: false,
        kind: "fragment",
        reason: "everyUtterance: need ≥4 words",
      };
    }
    // treat as submitable statement
  }

  const last = recent[recent.length - 1];
  if (last && now - last.at < cooldownMs) {
    return {
      ...base,
      shouldSubmit: false,
      kind: "cooldown",
      reason: `cooldown ${cooldownMs}ms`,
    };
  }

  const dup = recent.find(
    (r) => r.normalized === base.normalized && now - r.at < dedupeWindowMs
  );
  if (dup) {
    return {
      ...base,
      shouldSubmit: false,
      kind: "duplicate",
      reason: `duplicate within ${dedupeWindowMs}ms`,
    };
  }

  return {
    ...base,
    shouldSubmit: true,
    kind: base.shouldSubmit ? base.kind : "statement",
    reason:
      mode === "everyUtterance" && base.kind === "statement"
        ? "everyUtterance"
        : base.reason,
  };
}

/** Mutable gate for App — records successful auto-submits. */
export class AutoSubmitGate {
  private recent: { normalized: string; at: number }[] = [];
  private readonly maxRecent = 32;
  private readonly getNow: () => number;

  constructor(getNow: () => number = () => Date.now()) {
    this.getNow = getNow;
  }

  decide(utterance: string, opts: Omit<SubmitGateOpts, "now">): DetectResult {
    this.prune(opts.dedupeWindowMs ?? DEDUPE_WINDOW_MS);
    return shouldAutoSubmit(utterance, { ...opts, now: this.getNow }, this.recent);
  }

  /** Call after a submit is actually started. */
  recordSubmit(utterance: string): void {
    const normalized = normalizeUtterance(utterance);
    if (!normalized) return;
    this.recent.push({ normalized, at: this.getNow() });
    if (this.recent.length > this.maxRecent) {
      this.recent.splice(0, this.recent.length - this.maxRecent);
    }
  }

  clear(): void {
    this.recent = [];
  }

  private prune(windowMs: number): void {
    const now = this.getNow();
    this.recent = this.recent.filter((r) => now - r.at < windowMs);
  }
}
