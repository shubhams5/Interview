/**
 * One coherent latency record per submitted question.
 * Stages recorded at most once. Never stores transcript/answer text.
 */

import { nowMs } from "./timing";

export type QuestionStage =
  | "first_audio_chunk"
  | "first_partial_text"
  | "final_text"
  | "question_submitted"
  | "retrieval_done"
  | "llm_request_sent"
  | "first_token"
  | "answer_complete";

export const QUESTION_STAGES: QuestionStage[] = [
  "first_audio_chunk",
  "first_partial_text",
  "final_text",
  "question_submitted",
  "retrieval_done",
  "llm_request_sent",
  "first_token",
  "answer_complete",
];

export interface BackendLatency {
  request_id?: string;
  stages_ms?: Record<string, number>;
  durations_ms?: Record<string, number>;
  total_ms?: number;
}

export interface QuestionLatencySnapshot {
  requestId: string;
  backendRequestId?: string;
  stagesMs: Partial<Record<QuestionStage, number>>;
  backend?: BackendLatency;
  totalMs?: number;
}

let seq = 0;

function nextId(): string {
  seq += 1;
  return `q-${Date.now().toString(36)}-${seq}`;
}

export class QuestionLatencyTracker {
  requestId = "";
  private t0 = 0;
  private marks = new Map<QuestionStage, number>();
  private backend: BackendLatency | undefined;

  /** Start a new listen cycle — clears all stages. */
  resetListen(): void {
    this.requestId = "";
    this.t0 = 0;
    this.marks.clear();
    this.backend = undefined;
  }

  /**
   * Bind a submit request id. Keeps earlier audio/transcript marks from this
   * utterance; clears only post-submit stages.
   */
  begin(requestId?: string): string {
    this.requestId = requestId || nextId();
    if (!this.t0) this.t0 = nowMs();
    this.backend = undefined;
    for (const s of [
      "question_submitted",
      "retrieval_done",
      "llm_request_sent",
      "first_token",
      "answer_complete",
    ] as QuestionStage[]) {
      this.marks.delete(s);
    }
    return this.requestId;
  }

  /** Record stage once; returns elapsed ms from begin, or null if already set. */
  markOnce(stage: QuestionStage): number | null {
    if (!this.t0) this.begin();
    if (this.marks.has(stage)) return null;
    const elapsed = nowMs() - this.t0;
    this.marks.set(stage, elapsed);
    return elapsed;
  }

  applyBackend(latency: BackendLatency | null | undefined, backendRequestId?: string): void {
    if (!latency && !backendRequestId) return;
    this.backend = latency ? { ...latency } : this.backend;
    if (backendRequestId) {
      this.backend = { ...(this.backend || {}), request_id: backendRequestId };
    }
    const stages = latency?.stages_ms || {};
    if (stages.retrieval_done != null) this.markOnce("retrieval_done");
    if (stages.llm_request_sent != null) this.markOnce("llm_request_sent");
    if (stages.first_token != null) this.markOnce("first_token");
    if (stages.answer_complete != null) this.markOnce("answer_complete");
  }

  snapshot(): QuestionLatencySnapshot {
    const stagesMs: Partial<Record<QuestionStage, number>> = {};
    for (const [k, v] of this.marks) stagesMs[k] = Math.round(v);
    return {
      requestId: this.requestId,
      backendRequestId: this.backend?.request_id,
      stagesMs,
      backend: this.backend,
      totalMs: this.t0 ? Math.round(nowMs() - this.t0) : undefined,
    };
  }

  /** Compact one-line summary for diagnostics (no question text). */
  formatSummary(): string {
    const s = this.snapshot();
    const parts: string[] = [`id ${s.requestId}`];
    if (s.backendRequestId) parts.push(`be ${s.backendRequestId}`);
    for (const stage of QUESTION_STAGES) {
      const v = s.stagesMs[stage];
      if (v != null) parts.push(`${stage}=${v}ms`);
    }
    if (s.backend?.durations_ms) {
      for (const [k, v] of Object.entries(s.backend.durations_ms)) {
        parts.push(`${k}=${Math.round(v)}ms`);
      }
    }
    if (s.totalMs != null) parts.push(`total=${s.totalMs}ms`);
    return parts.join(" · ");
  }
}

/** Module singleton for the active question (listen → submit → answer). */
export const activeQuestionLatency = new QuestionLatencyTracker();

const recent: QuestionLatencySnapshot[] = [];
const MAX_RECENT = 20;

export function rememberQuestionLatency(snap: QuestionLatencySnapshot): void {
  recent.push(snap);
  if (recent.length > MAX_RECENT) recent.splice(0, recent.length - MAX_RECENT);
}

export function getRecentQuestionLatencies(): QuestionLatencySnapshot[] {
  return [...recent];
}

export function summarizeRecentQuestionLatencies(): string {
  if (!recent.length) return "No question latency samples yet.";
  return recent
    .slice(-8)
    .map((s) => {
      const be = s.backendRequestId ? ` be=${s.backendRequestId}` : "";
      const stages = QUESTION_STAGES.filter((k) => s.stagesMs[k] != null)
        .map((k) => `${k}=${s.stagesMs[k]}`)
        .join(" ");
      return `${s.requestId}${be} ${stages} total=${s.totalMs ?? "?"}`.trim();
    })
    .join("\n");
}
