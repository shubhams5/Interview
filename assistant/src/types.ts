import type { EmbeddingProviderId } from "./features/rag/embeddings";
import type { TranscriptionProviderKind } from "./features/transcription/types";

export type AnswerStatus =
  | "idle"
  | "listening"
  | "searching"
  | "streaming"
  | "complete"
  | "error";

export interface KbItem {
  id: string;
  topic: string;
  category: string;
  question: string;
  answer: string;
  tags?: string[];
  code?: string;
}

export interface RetrievedHit {
  id: string;
  question: string;
  answer: string;
  score: number;
  topic: string;
  category: string;
}

export interface OverlaySettings {
  opacity: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  /** Pause after final transcript before auto-submit */
  pauseMs: number;
  fastPathThreshold: number;
  hybridCacheThreshold: number;
  embeddingProvider: EmbeddingProviderId;
  sttProvider: TranscriptionProviderKind | "auto";
  localSttUrl: string;
  primaryModel: string;
  fallbackModel: string;
  /** When true, personal context appended to LLM prompts — UI must disclose */
  sendPersonalContextToLlm: boolean;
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
