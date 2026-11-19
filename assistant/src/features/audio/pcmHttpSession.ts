import { markOnce } from "../metrics/pipelineMarks";
import { LOCAL_STT_LIMITS } from "../transcription/localHttp";
import { recordSttTiming } from "../transcription/timings";
import { checkSttHealth, getCachedSttHealth } from "./sttHealth";
import type { AudioSourceId } from "./types";

export type Unsubscribe = () => void;

/**
 * Shared HTTP STT session fed by any PCM source (mic ScriptProcessor or WASAPI loopback).
 * Format: mono float32 @ 16 kHz — FastAPI STT (/session/.../audio on :8787).
 */
export class PcmHttpSession {
  private readonly baseUrl: string;
  private readonly source: AudioSourceId;
  private readonly chunkMs: number;
  private readonly firstChunkMs: number;
  private readonly silenceRms: number;
  private readonly silenceCommitMs: number;
  private readonly maxBufferSec: number;
  private readonly skipProbe: boolean;

  private want = false;
  private sending = false;
  private outstanding = 0;
  private sessionId = "";
  private pcmChunks: Float32Array[] = [];
  private flushTimer: number | null = null;
  private firstFlushTimer: number | null = null;
  private silenceStartedAt: number | null = null;
  private speechStartedAt: number | null = null;
  private lastCommitted = "";
  private autoCommitOnSilence = true;
  private pendingPartial = "";
  private finals: string[] = [];
  private sawSample = false;
  private sawSpeech = false;
  private postedOnce = false;

  private partialCbs = new Set<(text: string, source: AudioSourceId) => void>();
  private finalCbs = new Set<(text: string, source: AudioSourceId) => void>();
  private errorCbs = new Set<(error: Error, source: AudioSourceId) => void>();
  private levelCbs = new Set<(rms: number, source: AudioSourceId) => void>();

  constructor(
    source: AudioSourceId,
    opts: {
      baseUrl?: string;
      chunkMs?: number;
      firstChunkMs?: number;
      silenceRms?: number;
      silenceCommitMs?: number;
      autoCommitOnSilence?: boolean;
      /** Skip /health when Phase-1 already verified server */
      skipProbe?: boolean;
    } = {}
  ) {
    this.source = source;
    this.baseUrl = (opts.baseUrl || "http://127.0.0.1:8787").replace(/\/$/, "");
    this.chunkMs = opts.chunkMs ?? LOCAL_STT_LIMITS.chunkMs;
    this.firstChunkMs = opts.firstChunkMs ?? LOCAL_STT_LIMITS.firstChunkMs;
    this.silenceRms = opts.silenceRms ?? LOCAL_STT_LIMITS.silenceRms;
    this.silenceCommitMs = opts.silenceCommitMs ?? LOCAL_STT_LIMITS.silenceCommitMs;
    this.maxBufferSec = LOCAL_STT_LIMITS.maxBufferSec;
    this.autoCommitOnSilence = opts.autoCommitOnSilence ?? true;
    this.skipProbe = opts.skipProbe ?? false;
  }

  setAutoCommitOnSilence(enabled: boolean): void {
    this.autoCommitOnSilence = enabled;
  }

  onPartial(cb: (text: string, source: AudioSourceId) => void): Unsubscribe {
    this.partialCbs.add(cb);
    return () => this.partialCbs.delete(cb);
  }

  onFinal(cb: (text: string, source: AudioSourceId) => void): Unsubscribe {
    this.finalCbs.add(cb);
    return () => this.finalCbs.delete(cb);
  }

  onError(cb: (error: Error, source: AudioSourceId) => void): Unsubscribe {
    this.errorCbs.add(cb);
    return () => this.errorCbs.delete(cb);
  }

  onLevel(cb: (rms: number, source: AudioSourceId) => void): Unsubscribe {
    this.levelCbs.add(cb);
    return () => this.levelCbs.delete(cb);
  }

  async start(): Promise<void> {
    if (!this.skipProbe) {
      const cached = getCachedSttHealth();
      const ok = cached?.ok ?? (await checkSttHealth(this.baseUrl, { warmup: false })).ok;
      if (!ok) {
        throw new Error(`Local STT not reachable at ${this.baseUrl}`);
      }
    }
    await this.stop();
    this.want = true;
    this.sessionId = `${this.source}-${Date.now()}`;
    this.pcmChunks = [];
    this.silenceStartedAt = null;
    this.speechStartedAt = null;
    this.lastCommitted = "";
    this.pendingPartial = "";
    this.finals = [];
    this.sawSample = false;
    this.sawSpeech = false;
    this.postedOnce = false;
    // Fast first flush, then steady interval
    this.firstFlushTimer = window.setTimeout(() => {
      this.firstFlushTimer = null;
      void this.onInterval();
    }, this.firstChunkMs);
    this.flushTimer = window.setInterval(() => {
      void this.onInterval();
    }, this.chunkMs);
  }

  async stop(): Promise<void> {
    await this.finalizeStop();
  }

  /** Stop capture intake, wait in-flight, flush final, return combined finals. */
  async finalizeStop(): Promise<string> {
    this.want = false;
    if (this.firstFlushTimer != null) {
      window.clearTimeout(this.firstFlushTimer);
      this.firstFlushTimer = null;
    }
    if (this.flushTimer != null) {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    // Skip redundant wait when nothing in flight
    await this.waitIdle(12_000);
    const needsFlush =
      this.pcmChunks.length > 0 ||
      Boolean(this.pendingPartial?.trim()) ||
      (this.speechStartedAt != null && !this.combinedFinals().trim());
    if (needsFlush) {
      await this.flush(true);
      await this.waitIdle(12_000);
    }
    const text = this.combinedFinals();
    // End session without blocking return when we already have transcript
    const sid = this.sessionId;
    this.sessionId = "";
    if (sid) {
      void fetch(`${this.baseUrl}/session/${sid}/end`, { method: "POST" }).catch(() => undefined);
    }
    return text;
  }

  /** Push mono f32 @ 16k PCM from mic or system capture. Never silently dropped when listening. */
  pushPcm(samples: Float32Array, rmsHint?: number): void {
    if (!this.want || !samples.length) return;
    if (!this.sawSample) {
      this.sawSample = true;
      markOnce("first_audio_sample_received", this.source);
    }
    this.pcmChunks.push(new Float32Array(samples));
    const rms = rmsHint ?? calcRms(samples);
    if (!this.sawSpeech && rms >= this.silenceRms) {
      this.sawSpeech = true;
      markOnce("first_non_silent_audio_received", this.source);
    }
    this.levelCbs.forEach((cb) => cb(rms, this.source));
    this.trackEnergy(rms);
  }

  private combinedFinals(): string {
    if (this.finals.length) return this.finals.join(" ").trim();
    return this.pendingPartial.trim();
  }

  private trackEnergy(rms: number): void {
    const now = performance.now();
    if (rms >= this.silenceRms) {
      if (this.speechStartedAt == null) this.speechStartedAt = now;
      this.silenceStartedAt = null;
    } else if (this.speechStartedAt != null) {
      if (this.silenceStartedAt == null) this.silenceStartedAt = now;
    }
  }

  private async waitIdle(timeoutMs: number): Promise<void> {
    if (!this.sending && this.outstanding <= 0) return;
    const t0 = performance.now();
    while (this.sending || this.outstanding > 0) {
      if (performance.now() - t0 > timeoutMs) {
        throw new Error(`${this.source} STT request timed out waiting to finish`);
      }
      await sleep(25);
    }
  }

  private async onInterval(): Promise<void> {
    if (!this.want) return;
    const now = performance.now();
    const speechMs = this.speechStartedAt != null ? now - this.speechStartedAt : 0;
    const silenceMs = this.silenceStartedAt != null ? now - this.silenceStartedAt : 0;
    if (
      this.autoCommitOnSilence &&
      this.speechStartedAt != null &&
      silenceMs >= this.silenceCommitMs &&
      speechMs >= LOCAL_STT_LIMITS.minSpeechMs
    ) {
      await this.flush(true);
      this.speechStartedAt = null;
      this.silenceStartedAt = null;
      return;
    }
    if (this.pcmChunks.length) await this.flush(false);
  }

  private async flush(isFinal: boolean): Promise<void> {
    if (!this.sessionId) return;
    if (!this.pcmChunks.length && !isFinal) return;
    if (this.sending) {
      // Wait so stop/final never drops the last chunk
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
    if (!this.postedOnce) {
      this.postedOnce = true;
      markOnce("first_audio_chunk_ready", `${this.source}:${total}`);
      markOnce("first_audio_post_started", this.source);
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
            "X-Audio-Source": this.source,
          },
          body,
          signal: AbortSignal.timeout(30_000),
        }
      );
      recordSttTiming(`${this.source}-http`, performance.now() - t0);
      markOnce("first_audio_post_completed", this.source);
      if (!res.ok) {
        throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 120)}`);
      }
      const data = (await res.json()) as { type?: string; text?: string; infer_ms?: number };
      if (typeof data.infer_ms === "number") {
        recordSttTiming(`${this.source}-infer`, data.infer_ms);
      }
      const text = (data.text || "").trim();
      if (!text) {
        if (isFinal) this.pendingPartial = "";
        return;
      }
      markOnce("first_transcript_received", `${text.length} chars`);
      if (data.type === "partial" || (!isFinal && data.type !== "final")) {
        this.pendingPartial = text;
        this.partialCbs.forEach((cb) => cb(text, this.source));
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
      this.partialCbs.forEach((cb) => cb(utterance, this.source));
      this.finalCbs.forEach((cb) => cb(utterance, this.source));
    } catch (err) {
      if (!this.want && !isFinal) return;
      this.errorCbs.forEach((cb) =>
        cb(err instanceof Error ? err : new Error(String(err)), this.source)
      );
    } finally {
      this.sending = false;
      this.outstanding = Math.max(0, this.outstanding - 1);
    }
  }
}

function calcRms(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

