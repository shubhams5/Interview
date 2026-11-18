import { LOCAL_STT_LIMITS } from "../transcription/localHttp";
import type { TranscriptionProvider, Unsubscribe } from "../transcription/types";
import { PcmHttpSession } from "./pcmHttpSession";
import {
  listenSystemAudio,
  startSystemCapture,
  stopSystemCapture,
} from "./systemCapture";
import type { AudioInputMode, AudioSourceId } from "./types";

export interface MultiSourceOptions {
  baseUrl?: string;
  mode: AudioInputMode;
  /** Playback device id `out:Name` or empty for default */
  playbackDeviceId?: string;
  /**
   * Which source drives auto-submit finals into TranscriptionProvider.onFinal.
   * mic-only → mic; system-only → system; both → system (interviewer on call).
   */
  submitSource?: AudioSourceId;
  /** When false, silence does not emit finals — only finalizeStop. */
  autoCommitOnSilence?: boolean;
}

/**
 * Mic (getUserMedia) and/or WASAPI loopback → separate PcmHttpSession instances.
 * Streams stay separate; UI can show [mic]/[system] labels via onSourcedPartial.
 */
export class MultiSourceSttProvider implements TranscriptionProvider {
  readonly id = "multi-source-http";
  readonly label = "Multi-source STT";

  private readonly opts: MultiSourceOptions;
  private micSession: PcmHttpSession | null = null;
  private sysSession: PcmHttpSession | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private muteGain: GainNode | null = null;
  private unlistenSys: (() => void) | null = null;
  private want = false;

  private partialCbs = new Set<(text: string) => void>();
  private finalCbs = new Set<(text: string) => void>();
  private errorCbs = new Set<(error: Error) => void>();
  private sourcedPartialCbs = new Set<(text: string, source: AudioSourceId) => void>();
  private sourcedFinalCbs = new Set<(text: string, source: AudioSourceId) => void>();
  private levelCbs = new Set<(rms: number, source: AudioSourceId) => void>();

  private micLevel = 0;
  private sysLevel = 0;
  private autoCommitOnSilence: boolean;

  constructor(opts: MultiSourceOptions) {
    this.opts = opts;
    this.autoCommitOnSilence = opts.autoCommitOnSilence ?? true;
  }

  setAutoCommitOnSilence(enabled: boolean): void {
    this.autoCommitOnSilence = enabled;
    this.micSession?.setAutoCommitOnSilence(enabled);
    this.sysSession?.setAutoCommitOnSilence(enabled);
  }

  get micRms(): number {
    return this.micLevel;
  }

  get systemRms(): number {
    return this.sysLevel;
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

  onSourcedPartial(cb: (text: string, source: AudioSourceId) => void): Unsubscribe {
    this.sourcedPartialCbs.add(cb);
    return () => this.sourcedPartialCbs.delete(cb);
  }

  onSourcedFinal(cb: (text: string, source: AudioSourceId) => void): Unsubscribe {
    this.sourcedFinalCbs.add(cb);
    return () => this.sourcedFinalCbs.delete(cb);
  }

  onLevel(cb: (rms: number, source: AudioSourceId) => void): Unsubscribe {
    this.levelCbs.add(cb);
    return () => this.levelCbs.delete(cb);
  }

  private submitSource(): AudioSourceId {
    if (this.opts.submitSource) return this.opts.submitSource;
    if (this.opts.mode === "microphone") return "mic";
    if (this.opts.mode === "system") return "system";
    return "system"; // both: interviewer usually on system audio
  }

  private wireSession(session: PcmHttpSession): void {
    session.onPartial((text, source) => {
      this.sourcedPartialCbs.forEach((cb) => cb(text, source));
      this.partialCbs.forEach((cb) => cb(source === "mic" ? `[mic] ${text}` : `[system] ${text}`));
    });
    session.onFinal((text, source) => {
      this.sourcedFinalCbs.forEach((cb) => cb(text, source));
      if (source === this.submitSource()) {
        this.finalCbs.forEach((cb) => cb(text));
      } else {
        // Non-submit source: still show as partial-tagged live
        this.partialCbs.forEach((cb) => cb(source === "mic" ? `[mic] ${text}` : `[system] ${text}`));
      }
    });
    session.onError((err) => {
      this.errorCbs.forEach((cb) => cb(err));
    });
    session.onLevel((rms, source) => {
      if (source === "mic") this.micLevel = rms;
      else this.sysLevel = rms;
      this.levelCbs.forEach((cb) => cb(rms, source));
    });
  }

  async start(): Promise<void> {
    await this.stop();
    this.want = true;
    const url = this.opts.baseUrl;
    const mode = this.opts.mode;

    if (mode === "microphone" || mode === "both") {
      this.micSession = new PcmHttpSession("mic", {
        baseUrl: url,
        autoCommitOnSilence: this.autoCommitOnSilence,
      });
      this.wireSession(this.micSession);
      await this.micSession.start();
      await this.startMicCapture();
    }

    if (mode === "system" || mode === "both") {
      this.sysSession = new PcmHttpSession("system", {
        baseUrl: url,
        autoCommitOnSilence: this.autoCommitOnSilence,
      });
      this.wireSession(this.sysSession);
      await this.sysSession.start();
      await startSystemCapture(this.opts.playbackDeviceId || null);
      this.unlistenSys = await listenSystemAudio((chunk) => {
        if (!this.want || !this.sysSession) return;
        const samples = Float32Array.from(chunk.samples);
        this.sysSession.pushPcm(samples, chunk.rms);
      });
    }
  }

  async stop(): Promise<void> {
    await this.finalizeStop();
  }

  async finalizeStop(): Promise<string> {
    this.want = false;
    this.teardownMic();
    if (this.unlistenSys) {
      this.unlistenSys();
      this.unlistenSys = null;
    }
    await stopSystemCapture().catch(() => undefined);
    const submit = this.submitSource();
    const micText = this.micSession ? await this.micSession.finalizeStop() : "";
    const sysText = this.sysSession ? await this.sysSession.finalizeStop() : "";
    this.micSession = null;
    this.sysSession = null;
    this.micLevel = 0;
    this.sysLevel = 0;
    if (submit === "system") return sysText.trim() || micText.trim();
    return micText.trim() || sysText.trim();
  }

  async dispose(): Promise<void> {
    await this.stop();
    this.partialCbs.clear();
    this.finalCbs.clear();
    this.errorCbs.clear();
    this.sourcedPartialCbs.clear();
    this.sourcedFinalCbs.clear();
    this.levelCbs.clear();
  }

  private async startMicCapture(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia missing");
    }
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: LOCAL_STT_LIMITS.sampleRate });
    this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);
    this.processor = this.audioCtx.createScriptProcessor(
      LOCAL_STT_LIMITS.scriptProcessorBuffer,
      1,
      1
    );
    this.processor.onaudioprocess = (ev) => {
      if (!this.want || !this.micSession) return;
      const input = ev.inputBuffer.getChannelData(0);
      this.micSession.pushPcm(new Float32Array(input));
    };
    this.muteGain = this.audioCtx.createGain();
    this.muteGain.gain.value = 0;
    this.sourceNode.connect(this.processor);
    this.processor.connect(this.muteGain);
    this.muteGain.connect(this.audioCtx.destination);
  }

  private teardownMic(): void {
    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
      this.muteGain?.disconnect();
    } catch {
      /* ignore */
    }
    this.processor = null;
    this.sourceNode = null;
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
