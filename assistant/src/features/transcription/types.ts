export type Unsubscribe = () => void;

/** Shared STT contract for browser Web Speech and desktop local providers. */
export interface TranscriptionProvider {
  readonly id: string;
  readonly label: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
  onPartial(callback: (text: string) => void): Unsubscribe;
  onFinal(callback: (text: string) => void): Unsubscribe;
  onError(callback: (error: Error) => void): Unsubscribe;
}

export type TranscriptionProviderKind = "web-speech" | "local-http";

export interface TranscriptionStatus {
  kind: TranscriptionProviderKind | "none";
  label: string;
  ready: boolean;
  detail: string;
}
