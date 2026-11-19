import { checkSttHealth, getCachedSttHealth } from "../audio/sttHealth";
import { recordSttTiming } from "./timings";
import type { TranscriptionProvider, Unsubscribe } from "./types";

export interface LocalHttpSttOptions {
  baseUrl?: string;
  /** How often to flush PCM to server (ms). Default 600. */
  chunkMs?: number;
  /** RMS below this = silence. Default 0.01 */
  silenceRms?: number;
  /** Sustained silence to commit utterance (ms). Default 900 */
  silenceCommitMs?: number;
  /** Max audio seconds kept in server session window */
  maxBufferSec?: number;
  /** When false, silence does not emit finals — only finalizeStop. */
  autoCommitOnSilence?: boolean;
}

/**
 * Limits actually used by this provider (documented for README):
 * - chunkMs: 600 (flush interval)
 * - silenceCommitMs: 900 (utterance boundary)
 * - minSpeechMs before commit: ~400
 * - maxBufferSec: 12 (server-side window; older audio trimmed)
 * - sampleRate: 16000
 * - No character truncation of transcripts
 * - Partials update live only; finals fire once per silence-commit (if enabled)
 */
export const LOCAL_STT_LIMITS = {
  chunkMs: 600,
  /** Faster first flush after Start Mic — then fall back to chunkMs */
  firstChunkMs: 200,
  silenceRms: 0.01,
  silenceCommitMs: 900,
  minSpeechMs: 400,
  maxBufferSec: 12,
  sampleRate: 16000,
  scriptProcessorBuffer: 4096,
} as const;

export class LocalHttpSttProvider implements TranscriptionProvider {
  readonly id = "local-http";
  readonly label = "Local STT (HTTP)";

  private readonly baseUrl: string;
  private readonly chunkMs: number;
  private readonly silenceRms: number;
  private readonly silenceCommitMs: number;
  private readonly maxBufferSec: number;
  private autoCommitOnSilence: boolean;

  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private muteGain: GainNode | null = null;
  private wantListen = false;
  private sending = false;
  private outstanding = 0;
  private sessionId = "";
  private pcmChunks: Float32Array[] = [];
  private flushTimer: number | null = null;
  private silenceStartedAt: number | null = null;
  private speechStartedAt: number | null = null;
  private lastCommitted = "";
  private pendingPartial = "";
  private finals: string[] = [];

  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();

  constructor(opts: LocalHttpSttOptions = {}) {
    this.baseUrl = (opts.baseUrl || "http://127.0.0.1:8787").replace(/\/$/, "");
    this.chunkMs = opts.chunkMs ?? LOCAL_STT_LIMITS.chunkMs;
    this.silenceRms = opts.silenceRms ?? LOCAL_STT_LIMITS.silenceRms;
    this.silenceCommitMs = opts.silenceCommitMs ?? LOCAL_STT_LIMITS.silenceCommitMs;
    this.maxBufferSec = opts.maxBufferSec ?? LOCAL_STT_LIMITS.maxBufferSec;
    this.autoCommitOnSilence = opts.autoCommitOnSilence ?? true;
  }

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

  static async probe(baseUrl = "http://127.0.0.1:8787"): Promise<boolean> {
    const cached = getCachedSttHealth();
    if (cached) return cached.ok;
    const info = await checkSttHealth(baseUrl, { force: false, warmup: false });
    return info.ok;
  }

  async start(): Promise<void> {
    const healthy = await LocalHttpSttProvider.probe(this.baseUrl);
    if (!healthy) {
      throw new Error(
        `Local STT not reachable at ${this.baseUrl}. Start unified backend: cd assistant/python-rag && python -m app.main (pip install faster-whisper). Provider not switched silently.`
      );
    }

    await this.stop();
    this.wantListen = true;
    this.sessionId = `s-${Date.now()}`;
    this.pcmChunks = [];
    this.silenceStartedAt = null;
    this.speechStartedAt = null;
    this.lastCommitted = "";
    this.pendingPartial = "";
    this.finals = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia missing — mic unavailable in this runtime.");
    }

    const tMic = performance.now();
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      recordSttTiming("mic-open", performance.now() - tMic);
    } catch (err) {
      this.wantListen = false;
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        throw new Error("Microphone permission denied for local STT.");
      }
      throw err instanceof Error ? err : new Error(String(err));
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: LOCAL_STT_LIMITS.sampleRate });
    this.source = this.audioCtx.createMediaStreamSource(this.mediaStream);
    // ponytail: ScriptProcessor deprecated; ceiling = one mic client.
    this.processor = this.audioCtx.createScriptProcessor(
      LOCAL_STT_LIMITS.scriptProcessorBuffer,
      1,
      1
    );
    this.processor.onaudioprocess = (ev) => {
      if (!this.wantListen) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.pcmChunks.push(new Float32Array(input));
      this.trackEnergy(input);
    };
    this.muteGain = this.audioCtx.createGain();
    this.muteGain.gain.value = 0;
    this.source.connect(this.processor);
    this.processor.connect(this.muteGain);
    this.muteGain.connect(this.audioCtx.destination);

    this.flushTimer = window.setInterval(() => {
      void this.onInterval();
    }, this.chunkMs);
  }

  async stop(): Promise<void> {
    await this.finalizeStop();
  }

  async finalizeStop(): Promise<string> {
    this.wantListen = false;
    if (this.flushTimer != null) {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.waitIdle(12_000);
    const hasFinal = this.finals.length > 0 || Boolean(this.pendingPartial?.trim());
    const needsFlush =
      this.pcmChunks.length > 0 ||
      Boolean(this.pendingPartial?.trim()) ||
      (this.speechStartedAt != null && !hasFinal);
    if (needsFlush) {
      await this.flushChunk(true);
      await this.waitIdle(12_000);
    }
    this.teardownAudio();
    const text = this.finals.length
      ? this.finals.join(" ").trim()
      : this.pendingPartial.trim();
    const sid = this.sessionId;
    this.sessionId = "";
    if (sid) {
      void fetch(`${this.baseUrl}/session/${sid}/end`, { method: "POST" }).catch(() => undefined);
    }
    return text;
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.partialCbs.clear();
    this.finalCbs.clear();
    this.errorCbs.clear();
  }

  private async waitIdle(timeoutMs: number): Promise<void> {
    if (!this.sending && this.outstanding <= 0) return;
    const t0 = performance.now();
    while (this.sending || this.outstanding > 0) {
      if (performance.now() - t0 > timeoutMs) {
        throw new Error("Local STT request timed out waiting to finish");
      }
      await new Promise((r) => window.setTimeout(r, 25));
    }
  }

  private trackEnergy(input: Float32Array): void {
    let sum = 0;
    for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i];
    const rms = Math.sqrt(sum / Math.max(1, input.length));
    const now = performance.now();
    if (rms >= this.silenceRms) {
      if (this.speechStartedAt == null) this.speechStartedAt = now;
      this.silenceStartedAt = null;
    } else if (this.speechStartedAt != null) {
      if (this.silenceStartedAt == null) this.silenceStartedAt = now;
    }
  }

  private async onInterval(): Promise<void> {
    if (!this.wantListen) return;

    const now = performance.now();
    const speechMs = this.speechStartedAt != null ? now - this.speechStartedAt : 0;
    const silenceMs = this.silenceStartedAt != null ? now - this.silenceStartedAt : 0;

    if (
      this.autoCommitOnSilence &&
      this.speechStartedAt != null &&
      silenceMs >= this.silenceCommitMs &&
      speechMs >= LOCAL_STT_LIMITS.minSpeechMs
    ) {
      await this.flushChunk(true);
      this.speechStartedAt = null;
      this.silenceStartedAt = null;
      return;
    }

    if (this.pcmChunks.length) {
      await this.flushChunk(false);
    }
  }

  private teardownAudio(): void {
    try {
      this.processor?.disconnect();
      this.source?.disconnect();
      this.muteGain?.disconnect();
    } catch {
      /* ignore */
    }
    this.processor = null;
    this.source = null;
    this.muteGain = null;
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
    if (!this.sessionId) return;
    if (!this.pcmChunks.length && !isFinal) return;
    if (this.sending) {
      await this.waitIdle(20_000);
      if (!this.sessionId) return;
      if (!this.pcmChunks.length && !isFinal) return;
    }

    const chunks = this.pcmChunks;
    this.pcmChunks = [];
    const total = chunks.reduce((n, c) => n + c.length, 0);

    const merged = new Float32Array(total);
    let off = 0;
    for (const c of chunks) {
      merged.set(c, off);
      off += c.length;
    }

    const copy = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength);
    const body = new Blob([copy], { type: "application/octet-stream" });
    this.sending = true;
    this.outstanding += 1;
    const t0 = performance.now();
    try {
      const res = await fetch(
        `${this.baseUrl}/session/${this.sessionId}/audio?final=${isFinal ? "1" : "0"}&max_sec=${this.maxBufferSec}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-Sample-Rate": String(LOCAL_STT_LIMITS.sampleRate),
          },
          body,
          signal: AbortSignal.timeout(30_000),
        }
      );
      const httpMs = performance.now() - t0;
      if (!res.ok) {
        const msg = await res.text();
        recordSttTiming("http-error", httpMs, String(res.status));
        throw new Error(`Local STT ${res.status}: ${msg.slice(0, 160)}`);
      }
      const parseT0 = performance.now();
      const data = (await res.json()) as {
        type?: string;
        text?: string;
        infer_ms?: number;
      };
      recordSttTiming("http-roundtrip", httpMs);
      if (typeof data.infer_ms === "number") {
        recordSttTiming("server-infer", data.infer_ms);
      }
      recordSttTiming("parse", performance.now() - parseT0);

      const text = (data.text || "").trim();
      if (!text) {
        if (isFinal) this.pendingPartial = "";
        return;
      }

      if (data.type === "partial" || (!isFinal && data.type !== "final")) {
        this.pendingPartial = text;
        this.partialCbs.forEach((cb) => cb(text));
        return;
      }

      let utterance = text;
      if (this.lastCommitted && text.startsWith(this.lastCommitted)) {
        utterance = text.slice(this.lastCommitted.length).trim();
      }
      if (!utterance) utterance = text;
      if (utterance === this.lastCommitted) return;

      this.lastCommitted = text;
      this.pendingPartial = "";
      this.finals.push(utterance);
      this.partialCbs.forEach((cb) => cb(utterance));
      this.finalCbs.forEach((cb) => cb(utterance));
      recordSttTiming("final-emit", performance.now() - t0, `${utterance.length} chars`);
    } catch (err) {
      if (!this.wantListen && !isFinal) return;
      this.errorCbs.forEach((cb) =>
        cb(err instanceof Error ? err : new Error(String(err)))
      );
    } finally {
      this.sending = false;
      this.outstanding = Math.max(0, this.outstanding - 1);
    }
  }
}
