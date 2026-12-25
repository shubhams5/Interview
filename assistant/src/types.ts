import type { AudioInputMode } from "./features/audio/types";
import type { AnswerLengthMode } from "./features/llm/messages";
import type { LlmProviderMode } from "./features/llm/provider";

/** @deprecated TS n-gram index removed (Phase 8). Kept for settings JSON compat. */
/**
 * FE retrieval mode — must stay consistent with backend embed_enabled:
 * - ngram-hash → embed_enabled false (lexical / FTS only)
 * - bge-small → embed_enabled true (downloads ~130MB model)
 */
export type EmbeddingProviderId = "ngram-hash" | "bge-small" | "none";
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
export type AnswerFont = "proportional" | "monospace";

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
  /** Exclude overlay from screen shares & recordings (WDA_EXCLUDEFROMCAPTURE) */
  ghostMode: boolean;
  /** Pixels from top of work area (sits below webcam) */
  topOffset: number;
  windowWidth: number;
  windowHeight: number;
  horizontalAlign: HorizontalAlign;
  fontSizePx: number;
  lineHeight: number;
  answerFont: AnswerFont;
  displayMode: DisplayMode;
  /** Pause after final transcript before auto-submit */
  pauseMs: number;
  /** Longer pause (ms) when utterance looks incomplete (no '?' or closing request). */
  incompletePauseMs: number;
  /**
   * When true: silence commits utterance and may auto-submit while mic stays on
   * (gated by questionTriggerMode). When false: keep listening until Stop mic.
   */
  autoSubmitOnSilence: boolean;
  /**
   * When to auto-submit finalized speech:
   * - questionsOnly (default): only questions / explain prompts
   * - everyUtterance: legacy — submit most multi-word utterances after silence
   * - manual: never auto-submit; use Ask button
   */
  questionTriggerMode: "questionsOnly" | "everyUtterance" | "manual";
  /** Min ms between automatic submissions (default 3000). */
  autoSubmitCooldownMs: number;
  /**
   * Semantic embeddings choice. `ngram-hash` = off (default).
   * `bge-small` = on — syncs RAG_EMBED / /api/v1/retrieval/settings.
   */
  embeddingProvider: EmbeddingProviderId;
  /** Cross-encoder rerank (off by default; ~80MB + CPU) */
  rerankEnabled: boolean;
  /** Min FTS/concept score for KB-direct vs LLM (default 0.5) */
  kbRelevanceThreshold: number;
  sttProvider: TranscriptionProviderKind | "auto";
  localSttUrl: string;
  sttVocabBiasEnabled: boolean;
  sttInitialPrompt: string;
  sttHotwords: string;
  primaryModel: string;
  fallbackModel: string;
  /** OpenRouter / Ollama / auto chain */
  llmProviderMode: LlmProviderMode;
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaKeepAlive: string;
  /** User-editable model ids for chain providers (not frozen constants) */
  groqModel: string;
  geminiModel: string;
  answerLengthMode: AnswerLengthMode;
  /** When true, personal context appended to LLM prompts — UI must disclose */
  sendPersonalContextToLlm: boolean;
  /** Desktop audio capture mode (WASAPI loopback for system) */
  audioInputMode: AudioInputMode;
  /** Playback device id `out:…` for loopback; empty = default */
  playbackDeviceId: string;
  /** Appearance: follow Windows, or force light/dark */
  themePreference: ThemePreference;
  /**
   * When true, show compact per-question latency summary in Settings → Diagnostics.
   * Off by default — timings never include transcript/answer text.
   */
  showLatencySummary: boolean;
  /** Show the keyboard shortcut strip below the footer (default true). */
  showShortcutBar: boolean;
  /** Persist recent 20 Q&A pairs in localStorage (default false — session memory only). */
  persistHistory: boolean;
  /** True once the first-run onboarding wizard has been completed or skipped. */
  onboardingCompleted: boolean;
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
  toggleWindow: "Ctrl+Shift+\\",
  toggleClickThrough: "Ctrl+Shift+T",
  toggleListen: "Ctrl+Shift+L",
  moreDetail: "Ctrl+Shift+K",
  clear: "Ctrl+Shift+Backspace",
  openSettings: "Ctrl+Shift+;",
  scrollUp: "Ctrl+Shift+PgUp",
  scrollDown: "Ctrl+Shift+PgDn",
  exit: "Ctrl+Shift+Q",
} as const;
