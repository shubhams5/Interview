/**
 * Shared STT cadence / window limits (browser + Windows capture paths).
 * Aligned with python-rag Settings: stt_max_window_s=8, stt_partial_interval_ms=600.
 */
export const LOCAL_STT_LIMITS = {
  /** Partial flush interval (ms). */
  chunkMs: 600,
  /** Faster first flush after Start Mic — then fall back to chunkMs */
  firstChunkMs: 200,
  silenceRms: 0.01,
  /** Sustained silence to commit utterance (ms) */
  silenceCommitMs: 900,
  minSpeechMs: 400,
  /** Server-side current-utterance window (seconds). Was 12; Step 4 default 8. */
  maxBufferSec: 8,
  sampleRate: 16000,
  scriptProcessorBuffer: 4096,
} as const;

export type LocalSttLimits = typeof LOCAL_STT_LIMITS;
