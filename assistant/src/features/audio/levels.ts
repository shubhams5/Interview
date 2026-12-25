/**
 * Real PCM → RMS/peak → UI percent. No simulated meters.
 * Throttle UI updates via rAF.
 */

import { LOCAL_STT_LIMITS } from "../transcription/localHttp";
import {
  listenSystemAudio,
  startSystemCapture,
  stopSystemCapture,
} from "./systemCapture";

export interface LevelReading {
  rms: number;
  peak: number;
  /** 0–100 for UI bars */
  percent: number;
  available: boolean;
}

/** Percent threshold separating quiet room noise from active speech. */
export const SPEECH_LEVEL_THRESHOLD_PERCENT = 12;

export function classifyMicError(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || lower.includes("permission")) {
    return "Microphone permission denied — allow microphone access in Windows Privacy settings and retry.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || lower.includes("not found")) {
    return "No microphone found — plug in or enable an input device in Windows Sound settings.";
  }
  if (name === "NotReadableError" || name === "TrackStartError" || lower.includes("in use")) {
    return "Microphone is busy or unavailable — close other apps holding exclusive mic access and retry.";
  }
  if (lower.includes("getusermedia")) {
    return "Microphone API unavailable in this runtime — use the desktop app or a secure browser context (localhost/https).";
  }
  return msg ? `Microphone test failed: ${msg}` : "Microphone test failed.";
}

export function calcRmsPeak(samples: ArrayLike<number>): { rms: number; peak: number } {
  const n = samples.length;
  if (!n) return { rms: 0, peak: 0 };
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const v = samples[i];
    const a = Math.abs(v);
    sum += v * v;
    if (a > peak) peak = a;
  }
  return { rms: Math.sqrt(sum / n), peak };
}

/** Soft knee so quiet speech still moves the bar; loud stays ≤100. */
export function levelToPercent(rms: number, peak: number): number {
  const v = Math.max(rms * 1.8, peak * 0.65);
  if (v <= 0) return 0;
  const pct = Math.sqrt(Math.min(1, v / 0.22)) * 100;
  return Math.min(100, Math.round(pct));
}

export function readingFromSamples(samples: ArrayLike<number>, available = true): LevelReading {
  const { rms, peak } = calcRmsPeak(samples);
  return { rms, peak, percent: levelToPercent(rms, peak), available };
}

export function zeroReading(available = true): LevelReading {
  return { rms: 0, peak: 0, percent: 0, available };
}

type LevelCb = (reading: LevelReading) => void;

/** rAF-coalesced level publisher — one React setState per frame max. */
export function createLevelPump(onLevel: LevelCb): {
  push: (reading: LevelReading) => void;
  stop: () => void;
} {
  let pending: LevelReading | null = null;
  let raf = 0;
  const flush = () => {
    raf = 0;
    if (pending) {
      onLevel(pending);
      pending = null;
    }
  };
  return {
    push(reading) {
      pending = reading;
      if (!raf) raf = requestAnimationFrame(flush);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      pending = null;
      onLevel(zeroReading(true));
    },
  };
}

export interface MicTestHandle {
  stop: () => Promise<void>;
}

/** Mic-only analysis — no STT. Tracks disabled on stop. */
export async function startMicLevelTest(onLevel: LevelCb): Promise<MicTestHandle> {
  if (!navigator.mediaDevices?.getUserMedia) {
    onLevel({ ...zeroReading(false), available: false });
    throw new Error("getUserMedia missing");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctor({ sampleRate: LOCAL_STT_LIMITS.sampleRate });
  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(LOCAL_STT_LIMITS.scriptProcessorBuffer, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  const pump = createLevelPump(onLevel);
  processor.onaudioprocess = (ev) => {
    const input = ev.inputBuffer.getChannelData(0);
    pump.push(readingFromSamples(input, true));
  };
  source.connect(processor);
  processor.connect(mute);
  mute.connect(ctx.destination);
  return {
    async stop() {
      pump.stop();
      try {
        processor.disconnect();
        source.disconnect();
        mute.disconnect();
      } catch {
        /* ignore */
      }
      stream.getTracks().forEach((t) => t.stop());
      await ctx.close().catch(() => undefined);
    },
  };
}

export interface SysTestHandle {
  stop: () => Promise<void>;
}

/** WASAPI loopback level only — no STT session. */
export async function startSystemLevelTest(
  playbackDeviceId: string | null | undefined,
  onLevel: LevelCb
): Promise<SysTestHandle> {
  const pump = createLevelPump(onLevel);
  await startSystemCapture(playbackDeviceId || null);
  const unlisten = await listenSystemAudio((chunk) => {
    const samples = chunk.samples;
    if (samples?.length) {
      pump.push(readingFromSamples(samples, true));
    } else {
      pump.push({
        rms: chunk.rms,
        peak: chunk.rms,
        percent: levelToPercent(chunk.rms, chunk.rms),
        available: true,
      });
    }
  });
  return {
    async stop() {
      unlisten();
      pump.stop();
      await stopSystemCapture().catch(() => undefined);
    },
  };
}
