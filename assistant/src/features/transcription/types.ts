export type Unsubscribe = () => void;

/** Shared STT contract for browser Web Speech and desktop local providers. */
export interface TranscriptionProvider {
  readonly id: string;
  readonly label: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  /**
   * Stop accepting audio, wait for in-flight STT, flush final chunk, return
   * combined transcript for this listen session. May also emit onFinal.
   */
  finalizeStop(): Promise<string>;
  dispose(): Promise<void>;
  onPartial(callback: (text: string) => void): Unsubscribe;
  onFinal(callback: (text: string) => void): Unsubscribe;
  onError(callback: (error: Error) => void): Unsubscribe;
  /** When false, silence does not emit finals — only finalizeStop does. */
  setAutoCommitOnSilence?(enabled: boolean): void;
}

export type TranscriptionProviderKind = "web-speech" | "local-http";

export interface TranscriptionStatus {
  kind: TranscriptionProviderKind | "none";
  label: string;
  ready: boolean;
  detail: string;
}
