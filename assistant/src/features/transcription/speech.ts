export type Unsubscribe = () => void;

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

export class WebSpeechProvider {
  private recognition: SpeechRecognition | null = null;
  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();

  onPartialTranscript(cb: (text: string) => void): Unsubscribe {
    this.partialCbs.add(cb);
    return () => this.partialCbs.delete(cb);
  }

  onFinalTranscript(cb: (text: string) => void): Unsubscribe {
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

    this.stop();
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      let finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += text;
        else interim += text;
      }
      if (interim) this.partialCbs.forEach((cb) => cb(interim.trim()));
      if (finalText) this.finalCbs.forEach((cb) => cb(finalText.trim()));
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "aborted" || event.error === "no-speech") return;
      this.errorCbs.forEach((cb) => cb(new Error(event.error)));
    };

    this.recognition = recognition;
    recognition.start();
  }

  stop(): void {
    if (!this.recognition) return;
    try {
      this.recognition.onresult = null;
      this.recognition.onerror = null;
      this.recognition.stop();
    } catch {
      /* already stopped */
    }
    this.recognition = null;
  }
}
