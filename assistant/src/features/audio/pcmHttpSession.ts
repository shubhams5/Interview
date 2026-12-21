import { markOnce } from "../metrics/pipelineMarks";
import { activeQuestionLatency } from "../metrics/questionLatency";
import {
  applyTranscriptResponse,
  calcRms,
  endSttSession,
  mergePcmChunks,
  postSessionAudio,
  sleep,
} from "../transcription/sttHttpCore";
import {
  getEffectiveSttLimits,
  LOCAL_STT_LIMITS,
  syncSttLimitsFromBackend,
} from "../transcription/sttLimits";
import { recordSttTiming } from "../transcription/timings";
import { checkSttHealth, getCachedSttHealth } from "./sttHealth";
import type { AudioSourceId } from "./types";

export type Unsubscribe = () => void;

/**
 * Shared HTTP STT session fed by any PCM source (mic ScriptProcessor or WASAPI loopback).
 * Format: mono float32 @ 16 kHz — FastAPI STT (/session/.../audio on :8787).
 * Partials: at most one in-flight; newer chunks mark dirty (latest-wins). Finals always run.
 */
export class PcmHttpSession {
  private readonly baseUrl: string;
  private readonly source: AudioSourceId;
  private chunkMs: number;
  private firstChunkMs: number;
  private silenceRms: number;
  private silenceCommitMs: number;
  private minSpeechMs: number;
  private maxWindowSec: number;
  private maxUtteranceSec: number;
  private readonly customChunkMs?: number;
  private readonly customSilenceCommitMs?: number;
  private readonly customMaxWindowSec?: number;
  private readonly customMaxUtteranceSec?: number;
  private readonly skipProbe: boolean;

  private want = false;
  private sending = false;
  private outstanding = 0;
  /** Partial arrived while busy — flush once more after current returns. */
  private dirtyPartial = false;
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
  private hasUnsentSpeech = false;
  private bufferedSamples = 0;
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
      maxBufferSec?: number;
      maxUtteranceSec?: number;
      autoCommitOnSilence?: boolean;
      /** Skip /health when Phase-1 already verified server */
      skipProbe?: boolean;
    } = {}
  ) {
    this.source = source;
    this.baseUrl = (opts.baseUrl || "http://127.0.0.1:8787").replace(/\/$/, "");
    const limits = getEffectiveSttLimits();
    this.customChunkMs = opts.chunkMs;
    this.customSilenceCommitMs = opts.silenceCommitMs;
    this.customMaxWindowSec = opts.maxBufferSec;
    this.customMaxUtteranceSec = opts.maxUtteranceSec;
    this.chunkMs = opts.chunkMs ?? limits.chunkMs;
    this.firstChunkMs = opts.firstChunkMs ?? limits.firstChunkMs;
    this.silenceRms = opts.silenceRms ?? limits.silenceRms;
    this.silenceCommitMs = opts.silenceCommitMs ?? limits.silenceCommitMs;
    this.minSpeechMs = limits.minSpeechMs;
    this.maxWindowSec = opts.maxBufferSec ?? limits.maxWindowSec;
    this.maxUtteranceSec = opts.maxUtteranceSec ?? limits.maxUtteranceSec;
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
    const synced = await syncSttLimitsFromBackend(this.baseUrl);
    this.chunkMs = this.customChunkMs ?? synced.chunkMs;
    this.silenceCommitMs = this.customSilenceCommitMs ?? synced.silenceCommitMs;
    this.minSpeechMs = synced.minSpeechMs;
    this.maxWindowSec = this.customMaxWindowSec ?? synced.maxWindowSec;
    this.maxUtteranceSec = this.customMaxUtteranceSec ?? synced.maxUtteranceSec;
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
    this.hasUnsentSpeech = false;
    this.bufferedSamples = 0;
    this.postedOnce = false;
    this.dirtyPartial = false;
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
    await this.waitIdle(12_000);
    const needsFlush =
      this.sawSpeech && (this.hasUnsentSpeech || !this.combinedFinals().trim());
    if (needsFlush) {
      await this.flush(true);
      await this.waitIdle(12_000);
    } else if (this.sawSpeech && !this.hasUnsentSpeech && this.pendingPartial.trim()) {
      const committed = applyTranscriptResponse(
        { type: "final", text: this.pendingPartial },
        true,
        this.lastCommitted,
        this.pendingPartial
      );
      this.lastCommitted = committed.lastCommitted;
      this.pendingPartial = committed.pendingPartial;
      if (committed.kind === "final" && committed.utterance) {
        this.finals.push(committed.utterance);
      }
    }
    const text = this.combinedFinals();
    const sid = this.sessionId;
    this.sessionId = "";
    void endSttSession(this.baseUrl, sid);
    return text;
  }

  /** Push mono f32 @ 16k PCM from mic or system capture. Never silently dropped when listening. */
  pushPcm(samples: Float32Array, rmsHint?: number): void {
    if (!this.want || !samples.length) return;
    if (!this.sawSample) {
      this.sawSample = true;
      markOnce("first_audio_sample_received", this.source);
    }
    const copy = new Float32Array(samples);
    this.pcmChunks.push(copy);
    this.bufferedSamples += copy.length;
    const rms = rmsHint ?? calcRms(samples);
    if (rms >= this.silenceRms) {
      this.hasUnsentSpeech = true;
      if (!this.sawSpeech) {
        this.sawSpeech = true;
        markOnce("first_non_silent_audio_received", this.source);
      }
    } else if (!this.sawSpeech) {
      // Keep only a short 0.5s pre-roll while silent so we never upload pure silence.
      const maxPreRoll = Math.floor(LOCAL_STT_LIMITS.sampleRate * 0.5);
      while (this.bufferedSamples > maxPreRoll && this.pcmChunks.length > 1) {
        const dropped = this.pcmChunks.shift()!;
        this.bufferedSamples -= dropped.length;
      }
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
      speechMs >= this.minSpeechMs
    ) {
      if (!this.hasUnsentSpeech && this.pendingPartial.trim() && !this.sending) {
        this.emitFinalText(this.pendingPartial);
      } else {
        await this.flush(true);
      }
      this.speechStartedAt = null;
      this.silenceStartedAt = null;
      return;
    }
    if (this.pcmChunks.length && this.hasUnsentSpeech) await this.flush(false);
  }

  private emitFinalText(rawText: string): void {
    const applied = applyTranscriptResponse(
      { type: "final", text: rawText },
      true,
      this.lastCommitted,
      this.pendingPartial
    );
    this.lastCommitted = applied.lastCommitted;
    this.pendingPartial = applied.pendingPartial;
    if (applied.kind === "final" && applied.utterance) {
      activeQuestionLatency.markOnce("final_text");
      this.finals.push(applied.utterance);
      this.partialCbs.forEach((cb) => cb(applied.utterance!, this.source));
      this.finalCbs.forEach((cb) => cb(applied.utterance!, this.source));
    }
  }

  private async flush(isFinal: boolean): Promise<void> {
    if (!this.sessionId) return;
    if (!this.pcmChunks.length && !isFinal) return;

    if (isFinal) {
      // Finals take priority: wait any partial, then run
      await this.waitIdle(20_000);
      if (!this.sessionId) return;
      await this.doPost(true);
      return;
    }

    // Latest-wins: if a partial is in flight, keep PCM and mark dirty — never queue
    if (this.sending) {
      this.dirtyPartial = true;
      return;
    }

    await this.doPost(false);
    while (this.dirtyPartial && this.want && this.sessionId) {
      this.dirtyPartial = false;
      if (!this.pcmChunks.length) break;
      if (this.sending) {
        this.dirtyPartial = true;
        break;
      }
      await this.doPost(false);
    }
  }

  private async doPost(isFinal: boolean): Promise<void> {
    if (!this.sessionId) return;
    if (!this.pcmChunks.length && !isFinal) return;

    const chunks = this.pcmChunks;
    const hadSpeech = this.hasUnsentSpeech;
    this.pcmChunks = [];
    this.bufferedSamples = 0;
    this.hasUnsentSpeech = false;
    const merged = mergePcmChunks(chunks);
    if (!this.postedOnce) {
      this.postedOnce = true;
      markOnce("first_audio_chunk_ready", `${this.source}:${merged.length}`);
      markOnce("first_audio_post_started", this.source);
      activeQuestionLatency.markOnce("first_audio_chunk");
    }

    this.sending = true;
    this.outstanding += 1;
    try {
      const data = await postSessionAudio({
        baseUrl: this.baseUrl,
        sessionId: this.sessionId,
        pcm: merged,
        isFinal,
        maxBufferSec: isFinal ? this.maxUtteranceSec : this.maxWindowSec,
        extraHeaders: { "X-Audio-Source": this.source },
        timingLabel: `${this.source}-http`,
      });
      markOnce("first_audio_post_completed", this.source);
      if (typeof data.infer_ms === "number") {
        recordSttTiming(`${this.source}-infer`, data.infer_ms);
      }
      const applied = applyTranscriptResponse(
        data,
        isFinal,
        this.lastCommitted,
        this.pendingPartial
      );
      this.lastCommitted = applied.lastCommitted;
      this.pendingPartial = applied.pendingPartial;
      if (applied.kind === "skipped") {
        if (hadSpeech) this.hasUnsentSpeech = true;
        return;
      }
      if (applied.kind === "empty") return;
      markOnce("first_transcript_received", `${applied.text.length} chars`);
      activeQuestionLatency.markOnce("first_partial_text");
      if (applied.kind === "partial") {
        this.partialCbs.forEach((cb) => cb(applied.text, this.source));
        return;
      }
      if (applied.kind === "final" && applied.utterance) {
        activeQuestionLatency.markOnce("final_text");
        this.finals.push(applied.utterance);
        this.partialCbs.forEach((cb) => cb(applied.utterance!, this.source));
        this.finalCbs.forEach((cb) => cb(applied.utterance!, this.source));
      }
    } catch (err) {
      if (hadSpeech) this.hasUnsentSpeech = true;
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
