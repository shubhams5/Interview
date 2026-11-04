export type AnswerStatus = "idle" | "listening" | "searching" | "streaming" | "complete" | "error";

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
}

export interface AnswerState {
  status: AnswerStatus;
  question: string;
  answer: string;
  sources: RetrievedHit[];
  error?: string;
  mode?: "fast-path" | "llm";
}
