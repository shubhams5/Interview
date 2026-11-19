import type { AudioInputMode } from "./features/audio/types";
import type { AnswerLengthMode } from "./features/llm/messages";
import type { LlmProviderMode } from "./features/llm/provider";

/** @deprecated TS n-gram index removed (Phase 8). Kept for settings JSON compat. */
export type EmbeddingProviderId = "ngram-hash" | "none";
import type { TranscriptionProviderKind } from "./features/transcription/types";

export type AnswerStatus =
  | "idle"
  | "listening"
  | "searching"
  | "streaming"
  | "complete"
  | "error";

export type HorizontalAlign = "left" | "center" | "right";
export type DisplayMode = "compact" | "expanded";
export type ThemePreference = "system" | "light" | "dark";

export interface KbItem {
  id: string;
  topic: string;
  category: string;
  question: string;
  answer: string;
  tags?: string[];
  code?: string;
}

export type RetrievalMatchType =
  | "exact"
  | "alias"
  | "keyword"
  | "bm25"
  | "ngram"
  | "hybrid";

export interface HitScoreBreakdown {
  keyword?: number;
  bm25?: number;
  ngram?: number;
  rrf?: number;
  exact?: number;
  alias?: number;
}

export interface RetrievedHit {
  id: string;
  question: string;
  answer: string;
  /** Final ranking / calibrated confidence contribution (0–1 for hybrid path; legacy raw for exact). */
  score: number;
  topic: string;
  category: string;
  sourceTitle?: string;
  sourceUrl?: string;
  sourceLicense?: string;
  code?: string;
  followUps?: Array<{ question: string; answer: string }>;
  matchTypes?: RetrievalMatchType[];
  scores?: HitScoreBreakdown;
  contributedToAnswer?: boolean;
  likelyUnrelated?: boolean;
  /** retrieved | selected | used | rejected */
  selectionRole?: "retrieved" | "selected" | "used" | "rejected";
  selectionReason?: string;
}

export interface OverlaySettings {
  opacity: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  skipTaskbar: boolean;
  frameless: boolean;
  /** Pixels from top of work area (sits below webcam) */
  topOffset: number;
  windowWidth: number;
  windowHeight: number;
  horizontalAlign: HorizontalAlign;
  fontSizePx: number;
  lineHeight: number;
  answerMaxHeightPx: number;
  displayMode: DisplayMode;
  /** Pause after final transcript before auto-submit */
  pauseMs: number;
  /**
   * When true: silence commits utterance and auto-submits while mic stays on.
   * When false: keep listening until Stop mic, then finalize + submit once.
   */
  autoSubmitOnSilence: boolean;
  fastPathThreshold: number;
  hybridCacheThreshold: number;
  /** @deprecated unused — Ask uses Python RAG */
  embeddingProvider: EmbeddingProviderId;
  sttProvider: TranscriptionProviderKind | "auto";
  localSttUrl: string;
  primaryModel: string;
  fallbackModel: string;
  /** OpenRouter / Ollama / explicit fallback chains */
  llmProviderMode: LlmProviderMode;
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaKeepAlive: string;
  answerLengthMode: AnswerLengthMode;
  /** When true, personal context appended to LLM prompts — UI must disclose */
  sendPersonalContextToLlm: boolean;
  /** Desktop audio capture mode (WASAPI loopback for system) */
  audioInputMode: AudioInputMode;
  /** Playback device id `out:…` for loopback; empty = default */
  playbackDeviceId: string;
  /** Appearance: follow Windows, or force light/dark */
  themePreference: ThemePreference;
}

export interface AnswerState {
  status: AnswerStatus;
  question: string;
  answer: string;
  sources: RetrievedHit[];
  error?: string;
  mode?: "fast-path" | "llm";
  timingsLabel?: string;
}

/** Documented defaults — registered in Rust (not freely remapped at runtime). */
export const DEFAULT_SHORTCUTS = {
  toggleWindow: "Ctrl+Shift+A",
  toggleClickThrough: "Ctrl+Shift+Space",
  toggleListen: "Ctrl+Shift+L",
  openSettings: "Ctrl+Shift+,",
  scrollUp: "Ctrl+Shift+↑",
  scrollDown: "Ctrl+Shift+↓",
  exit: "Ctrl+Shift+Q",
} as const;
