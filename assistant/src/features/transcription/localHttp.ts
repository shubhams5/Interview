import type { TranscriptionProvider, Unsubscribe } from "./types";

export interface LocalHttpSttOptions {
  /** Base URL of local faster-whisper (or compatible) server. Default http://127.0.0.1:8765 */
  baseUrl?: string;
  /** PCM chunk send interval ms */
  chunkMs?: number;
}

/**
 * Desktop-oriented STT via local HTTP server (see assistant/scripts/local_stt_server.py).
 * Does not claim mic works until server responds to /health.
 * Partials: server may emit {type:"partial"|"final", text}; otherwise finals only.
 */
export class LocalHttpSttProvider implements TranscriptionProvider {
  readonly id = "local-http";
  readonly label = "Local STT (HTTP)";

  private readonly baseUrl: string;
  private readonly chunkMs: number;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private wantListen = false;
  private sending = false;
  private sessionId = "";
  private pcmChunks: Float32Array[] = [];
  private flushTimer: number | null = null;
  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();

  constructor(opts: LocalHttpSttOptions = {}) {
    this.baseUrl = (opts.baseUrl || "http://127.0.0.1:8765").replace(/\/$/, "");
    this.chunkMs = opts.chunkMs ?? 1200;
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

  static async probe(baseUrl = "http://127.0.0.1:8765"): Promise<boolean> {
    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/health`, {
        signal: AbortSignal.timeout(1500),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async start(): Promise<void> {
    const healthy = await LocalHttpSttProvider.probe(this.baseUrl);
    if (!healthy) {
      throw new Error(
        `Local STT server not reachable at ${this.baseUrl}. Start scripts/local_stt_server.py (see README). Provider not switched silently.`
      );
    }

    await this.stop();
    this.wantListen = true;
    this.sessionId = `s-${Date.now()}`;
    this.pcmChunks = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia missing — mic unavailable in this runtime.");
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    } catch (err) {
      this.wantListen = false;
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        throw new Error("Microphone permission denied for local STT.");
      }
      throw err instanceof Error ? err : new Error(String(err));
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: 16000 });
    this.source = this.audioCtx.createMediaStreamSource(this.mediaStream);
    // ponytail: ScriptProcessor deprecated; ceiling = one mic client. Upgrade to AudioWorklet when needed.
    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (ev) => {
      if (!this.wantListen) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.pcmChunks.push(new Float32Array(input));
    };
    this.source.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);

    this.flushTimer = window.setInterval(() => {
      void this.flushChunk(false);
    }, this.chunkMs);
  }

  async stop(): Promise<void> {
    this.wantListen = false;
    if (this.flushTimer != null) {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.pcmChunks.length) {
      await this.flushChunk(true);
    }
    this.teardownAudio();
    try {
      if (this.sessionId) {
        await fetch(`${this.baseUrl}/session/${this.sessionId}/end`, { method: "POST" });
      }
    } catch {
      /* server optional on teardown */
    }
    this.sessionId = "";
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.partialCbs.clear();
    this.finalCbs.clear();
    this.errorCbs.clear();
  }

  private teardownAudio(): void {
    try {
      this.processor?.disconnect();
      this.source?.disconnect();
    } catch {
      /* ignore */
    }
    this.processor = null;
    this.source = null;
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  private async flushChunk(isFinal: boolean): Promise<void> {
    if (this.sending || !this.sessionId) return;
    if (!this.pcmChunks.length && !isFinal) return;

    const chunks = this.pcmChunks;
    this.pcmChunks = [];
    const total = chunks.reduce((n, c) => n + c.length, 0);
    if (!total && !isFinal) return;

    const merged = new Float32Array(total);
    let off = 0;
    for (const c of chunks) {
      merged.set(c, off);
      off += c.length;
    }

    // float32 LE PCM in body; server converts
    const copy = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength);
    const body = new Blob([copy], { type: "application/octet-stream" });
    this.sending = true;
    try {
      const res = await fetch(
        `${this.baseUrl}/session/${this.sessionId}/audio?final=${isFinal ? "1" : "0"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream", "X-Sample-Rate": "16000" },
          body,
        }
      );
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(`Local STT ${res.status}: ${msg.slice(0, 160)}`);
      }
      const data = (await res.json()) as { type?: string; text?: string };
      const text = (data.text || "").trim();
      if (!text) return;
      if (data.type === "partial") {
        this.partialCbs.forEach((cb) => cb(text));
      } else {
        this.partialCbs.forEach((cb) => cb(text));
        this.finalCbs.forEach((cb) => cb(text));
      }
    } catch (err) {
      if (!this.wantListen && !isFinal) return;
      this.errorCbs.forEach((cb) =>
        cb(err instanceof Error ? err : new Error(String(err)))
      );
    } finally {
      this.sending = false;
    }
  }
}
