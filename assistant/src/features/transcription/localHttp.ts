import { PcmHttpSession } from "../audio/pcmHttpSession";
import { checkSttHealth, getCachedSttHealth } from "../audio/sttHealth";
import { recordSttTiming } from "./timings";
import { getEffectiveSttLimits, LOCAL_STT_LIMITS } from "./sttLimits";
import type { TranscriptionProvider, Unsubscribe } from "./types";

export { LOCAL_STT_LIMITS } from "./sttLimits";

export interface LocalHttpSttOptions {
  baseUrl?: string;
  /** How often to flush PCM to server (ms). Default 1000. */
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
 * Mic capture → shared PcmHttpSession (same flush/finalize/error path as system audio).
 * Limits: see LOCAL_STT_LIMITS (window 8s, partial interval 1000ms).
 */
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
  private session: PcmHttpSession | null = null;

  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();

  private unsubPartial: Unsubscribe | null = null;
  private unsubFinal: Unsubscribe | null = null;
  private unsubError: Unsubscribe | null = null;

  constructor(opts: LocalHttpSttOptions = {}) {
    this.baseUrl = (opts.baseUrl || "http://127.0.0.1:8787").replace(/\/$/, "");
    const limits = getEffectiveSttLimits();
    this.chunkMs = opts.chunkMs ?? limits.chunkMs;
    this.silenceRms = opts.silenceRms ?? limits.silenceRms;
    this.silenceCommitMs = opts.silenceCommitMs ?? limits.silenceCommitMs;
    this.maxBufferSec = opts.maxBufferSec ?? limits.maxWindowSec;
    this.autoCommitOnSilence = opts.autoCommitOnSilence ?? true;
  }

  setAutoCommitOnSilence(enabled: boolean): void {
    this.autoCommitOnSilence = enabled;
    this.session?.setAutoCommitOnSilence(enabled);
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
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        throw new Error("Microphone permission denied for local STT.");
      }
      throw err instanceof Error ? err : new Error(String(err));
    }

    this.session = new PcmHttpSession("mic", {
      baseUrl: this.baseUrl,
      chunkMs: this.chunkMs,
      silenceRms: this.silenceRms,
      silenceCommitMs: this.silenceCommitMs,
      maxBufferSec: this.maxBufferSec,
      autoCommitOnSilence: this.autoCommitOnSilence,
      skipProbe: true,
    });
    this.unsubPartial = this.session.onPartial((text) => {
      this.partialCbs.forEach((cb) => cb(text));
    });
    this.unsubFinal = this.session.onFinal((text) => {
      this.finalCbs.forEach((cb) => cb(text));
    });
    this.unsubError = this.session.onError((err) => {
      this.errorCbs.forEach((cb) => cb(err));
    });
    await this.session.start();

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
      if (!this.session) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.session.pushPcm(new Float32Array(input));
    };
    this.muteGain = this.audioCtx.createGain();
    this.muteGain.gain.value = 0;
    this.source.connect(this.processor);
    this.processor.connect(this.muteGain);
    this.muteGain.connect(this.audioCtx.destination);
  }

  async stop(): Promise<void> {
    await this.finalizeStop();
  }

  async finalizeStop(): Promise<string> {
    const text = this.session ? await this.session.finalizeStop() : "";
    this.clearSessionHooks();
    this.session = null;
    this.teardownAudio();
    return text;
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.partialCbs.clear();
    this.finalCbs.clear();
    this.errorCbs.clear();
  }

  private clearSessionHooks(): void {
    this.unsubPartial?.();
    this.unsubFinal?.();
    this.unsubError?.();
    this.unsubPartial = null;
    this.unsubFinal = null;
    this.unsubError = null;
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
}
