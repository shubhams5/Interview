/**
 * Shared STT cadence / window limits.
 * Fallback defaults match python-rag Settings (`app/config.py`) and are
 * refreshed from GET /api/v1/stt/settings via `syncSttLimitsFromBackend`.
 */
import { resolveSttAuthHeaders } from "./sttAuth";

export interface LocalSttLimits {
  /** Partial flush interval (ms). */
  chunkMs: number;
  /** Faster first flush after Start Mic — then fall back to chunkMs */
  firstChunkMs: number;
  silenceRms: number;
  /** Sustained silence to commit utterance (ms) */
  silenceCommitMs: number;
  minSpeechMs: number;
  /** Partial preview window (seconds). */
  maxWindowSec: number;
  /** Full utterance cap (seconds). */
  maxUtteranceSec: number;
  /** Back-compat alias for partial preview window (seconds). */
  maxBufferSec: number;
  sampleRate: number;
  scriptProcessorBuffer: number;
}

export const LOCAL_STT_LIMITS: Readonly<LocalSttLimits> = {
  chunkMs: 600,
  firstChunkMs: 200,
  silenceRms: 0.01,
  silenceCommitMs: 900,
  minSpeechMs: 400,
  maxWindowSec: 8,
  maxUtteranceSec: 60,
  maxBufferSec: 8,
  sampleRate: 16000,
  scriptProcessorBuffer: 4096,
};

let effectiveLimits: LocalSttLimits = { ...LOCAL_STT_LIMITS };

export function getEffectiveSttLimits(): LocalSttLimits {
  return { ...effectiveLimits };
}

export function resetEffectiveSttLimits(): void {
  effectiveLimits = { ...LOCAL_STT_LIMITS };
}

export interface BackendSttLimitsPayload {
  max_window_s?: number;
  max_utterance_s?: number;
  partial_interval_ms?: number;
  silence_commit_ms?: number;
  min_speech_ms?: number;
  sample_rate?: number;
}

export function applyBackendSttLimits(data: BackendSttLimitsPayload): LocalSttLimits {
  const next = { ...effectiveLimits };
  if (typeof data.max_window_s === "number" && data.max_window_s > 0) {
    next.maxWindowSec = data.max_window_s;
    next.maxBufferSec = data.max_window_s;
  }
  if (typeof data.max_utterance_s === "number" && data.max_utterance_s > 0) {
    next.maxUtteranceSec = data.max_utterance_s;
  }
  if (typeof data.partial_interval_ms === "number" && data.partial_interval_ms > 0) {
    next.chunkMs = data.partial_interval_ms;
  }
  if (typeof data.silence_commit_ms === "number" && data.silence_commit_ms > 0) {
    next.silenceCommitMs = data.silence_commit_ms;
  }
  if (typeof data.min_speech_ms === "number" && data.min_speech_ms >= 0) {
    next.minSpeechMs = data.min_speech_ms;
  }
  if (typeof data.sample_rate === "number" && data.sample_rate >= 8000) {
    next.sampleRate = data.sample_rate;
  }
  effectiveLimits = next;
  return getEffectiveSttLimits();
}

export async function syncSttLimitsFromBackend(baseUrl: string): Promise<LocalSttLimits> {
  const root = baseUrl.replace(/\/api\/v1\/stt\/?$/, "").replace(/\/$/, "");
  if (!root) return getEffectiveSttLimits();
  try {
    const headers = await resolveSttAuthHeaders();
    const res = await fetch(`${root}/api/v1/stt/settings`, {
      headers,
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return getEffectiveSttLimits();
    const data = (await res.json()) as BackendSttLimitsPayload;
    return applyBackendSttLimits(data);
  } catch {
    return getEffectiveSttLimits();
  }
}
