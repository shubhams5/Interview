import type { TranscriptionProvider, Unsubscribe } from "./types";

type SpeechRecognitionCtor = new () => SpeechRecognition;

function getCtor(): SpeechRecognitionCtor | null {
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function speechSupported(): boolean {
  return Boolean(getCtor());
}

function micDeniedMessage(): string {
  const tauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  if (tauri) {
    return "not-allowed — mic blocked in WebView. Allow mic when prompted, or delete %LOCALAPPDATA%\\com.interview.assistant\\EBWebView and retry.";
  }
  return "not-allowed — mic blocked for this site. Click lock icon in address bar → allow microphone → reload.";
}

/** Browser Chrome/Edge Web Speech. Unreliable in Tauri WebView2 (Google STT network). */
export class WebSpeechProvider implements TranscriptionProvider {
  readonly id = "web-speech";
  readonly label = "Web Speech API";

  private recognition: SpeechRecognition | null = null;
  private mediaStream: MediaStream | null = null;
  private wantListen = false;
  private finals = "";
  private lastInterim = "";
  private uttered: string[] = [];
  private autoCommitOnSilence = true;
  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();

  setAutoCommitOnSilence(enabled: boolean): void {
    this.autoCommitOnSilence = enabled;
  }

  onPartial(cb: (text: string) => void): Unsubscribe {
    this.partialCbs.add(cb);
    return () => this.partialCbs.delete(cb);
  }

  onFinal(cb: (text: string) => void): Unsubscribe {
    this.finalCbs.add(cb);
    return () => this.finalCbs.delete(cb);
  }

  onError(cb: (error: Error) => void): Unsubscribe {
    this.errorCbs.add(cb);
    return () => this.errorCbs.delete(cb);
  }

  async start(): Promise<void> {
    const Ctor = getCtor();
    if (!Ctor) throw new Error("Web Speech API not supported in this browser");

    await this.stop();
    this.wantListen = true;
    this.finals = "";
    this.lastInterim = "";
    this.uttered = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia missing — use Chrome/Edge or allow secure context.");
    }
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      this.wantListen = false;
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        throw new Error(micDeniedMessage());
      }
      throw err instanceof Error ? err : new Error(String(err));
    }

    this.attachRecognition(Ctor);
  }

  async stop(): Promise<void> {
    await this.finalizeStop();
  }

  async finalizeStop(): Promise<string> {
    this.wantListen = false;
    this.teardownRecognition();
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    const interim = this.lastInterim.trim();
    if (interim) {
      this.uttered.push(interim);
      this.finalCbs.forEach((cb) => cb(interim));
      this.lastInterim = "";
    }
    return this.uttered.join(" ").trim() || this.finals.trim();
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.partialCbs.clear();
    this.finalCbs.clear();
    this.errorCbs.clear();
  }

  private attachRecognition(Ctor: SpeechRecognitionCtor): void {
    this.teardownRecognition();
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      let chunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) chunk += text;
        else interim += text;
      }
      this.lastInterim = interim.trim();
      if (chunk) {
        const utterance = chunk.trim();
        this.finals = `${this.finals} ${utterance}`.trim();
        this.uttered.push(utterance);
        this.lastInterim = "";
        // Continuous: emit finals for silence/segment commits. Stop-only: still
        // record; App gates auto-submit via autoSubmitOnSilence.
        if (this.autoCommitOnSilence) {
          this.finalCbs.forEach((cb) => cb(utterance));
        }
      }
      const display = [this.finals, interim.trim()].filter(Boolean).join(" ").trim();
      if (display) this.partialCbs.forEach((cb) => cb(display));
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "aborted" || event.error === "no-speech") return;
      this.wantListen = false;
      if (event.error === "not-allowed") {
        this.errorCbs.forEach((cb) => cb(new Error(micDeniedMessage())));
        return;
      }
      if (event.error === "network") {
        const tauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
        this.errorCbs.forEach((cb) =>
          cb(
            new Error(
              tauri
                ? "network — WebView2 has no Google STT. Use local STT server (see README) or browser npm run dev / Type Q."
                : "network — Speech service unreachable (firewall/VPN?). Try again or Type Q."
            )
          )
        );
        return;
      }
      this.errorCbs.forEach((cb) => cb(new Error(event.error)));
    };

    recognition.onend = () => {
      if (!this.wantListen) return;
      try {
        recognition.start();
      } catch {
        window.setTimeout(() => {
          if (this.wantListen) this.attachRecognition(Ctor);
        }, 250);
      }
    };

    this.recognition = recognition;
    recognition.start();
  }

  private teardownRecognition(): void {
    if (!this.recognition) return;
    const rec = this.recognition;
    this.recognition = null;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.stop();
    } catch {
      /* already stopped */
    }
  }
}
