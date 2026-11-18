/**
 * Phase-1 audio preparation at app launch (async, non-blocking).
 * Does not capture/transmit until Start Mic.
 */

import { mark } from "../metrics/pipelineMarks";
import { LOCAL_STT_LIMITS } from "../transcription/localHttp";
import { listAudioDevices } from "./systemCapture";
import { checkSttHealth, type SttHealthInfo } from "./sttHealth";
import type { AudioDeviceInfo, AudioInputMode } from "./types";

export type PrepState =
  | "not_initialized"
  | "initializing"
  | "ready"
  | "partially_ready"
  | "error";

export interface AudioPrepSnapshot {
  state: PrepState;
  micPermission: "unknown" | "granted" | "denied" | "prompt";
  devices: AudioDeviceInfo[];
  stt: SttHealthInfo | null;
  audioContextReady: boolean;
  errors: string[];
  detail: string;
}

type Listener = (snap: AudioPrepSnapshot) => void;

let snapshot: AudioPrepSnapshot = {
  state: "not_initialized",
  micPermission: "unknown",
  devices: [],
  stt: null,
  audioContextReady: false,
  errors: [],
  detail: "Not initialized",
};

let sharedCtx: AudioContext | null = null;
let prepPromise: Promise<AudioPrepSnapshot> | null = null;
const listeners = new Set<Listener>();

export function getAudioPrep(): AudioPrepSnapshot {
  return snapshot;
}

export function subscribeAudioPrep(cb: Listener): () => void {
  listeners.add(cb);
  cb(snapshot);
  return () => listeners.delete(cb);
}

function emit(partial: Partial<AudioPrepSnapshot>): void {
  snapshot = { ...snapshot, ...partial };
  listeners.forEach((cb) => cb(snapshot));
}

/** Reuse one AudioContext across listen cycles (created suspended). */
export function getPreparedAudioContext(): AudioContext | null {
  return sharedCtx;
}

export async function ensureAudioContext(): Promise<AudioContext> {
  if (sharedCtx && sharedCtx.state !== "closed") return sharedCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  sharedCtx = new Ctor({ sampleRate: LOCAL_STT_LIMITS.sampleRate });
  if (sharedCtx.state === "running") await sharedCtx.suspend();
  emit({ audioContextReady: true });
  return sharedCtx;
}

async function queryMicPermission(): Promise<AudioPrepSnapshot["micPermission"]> {
  try {
    const nav = navigator.permissions;
    if (!nav?.query) return "unknown";
    const r = await nav.query({ name: "microphone" as PermissionName });
    if (r.state === "granted") return "granted";
    if (r.state === "denied") return "denied";
    return "prompt";
  } catch {
    return "unknown";
  }
}

/**
 * Warm permission without keeping a live recording stream.
 * Opens mic briefly then stops tracks — next getUserMedia is fast.
 */
async function warmMicPermission(): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("getUserMedia missing");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  stream.getTracks().forEach((t) => t.stop());
}

export interface PrepareOpts {
  localSttUrl: string;
  audioInputMode: AudioInputMode;
  /** Warm STT model load if server up but model cold */
  warmupModel?: boolean;
}

/** Async Phase-1 prep. Safe to call multiple times — coalesces. */
export async function prepareAudioSubsystem(opts: PrepareOpts): Promise<AudioPrepSnapshot> {
  if (prepPromise) return prepPromise;
  if (snapshot.state === "ready" || snapshot.state === "partially_ready") {
    // Refresh STT cache lightly
    void checkSttHealth(opts.localSttUrl, { warmup: false });
    return snapshot;
  }

  prepPromise = (async () => {
    mark("audio_initialization_started");
    emit({ state: "initializing", errors: [], detail: "Initializing…" });
    const errors: string[] = [];
    const mode = opts.audioInputMode;
    const needMic = mode === "microphone" || mode === "both";
    const needSys = mode === "system" || mode === "both";

    mark("device_enumeration_started");
    let devices: AudioDeviceInfo[] = [];
    try {
      devices = await listAudioDevices();
    } catch (err) {
      errors.push(`devices: ${err instanceof Error ? err.message : String(err)}`);
    }
    mark("device_enumeration_completed", `${devices.length} devices`);

    let micPermission = await queryMicPermission();
    if (needMic) {
      mark("microphone_preparation_started");
      try {
        await ensureAudioContext();
        if (micPermission !== "granted") {
          await warmMicPermission();
          micPermission = "granted";
        } else {
          // Still ensure AudioContext exists; skip re-prompt
          await ensureAudioContext();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`mic: ${msg}`);
        if (/NotAllowed|Permission|denied/i.test(msg)) micPermission = "denied";
      }
      mark("microphone_preparation_completed", micPermission);
    }

    if (needSys) {
      mark("system_audio_preparation_started");
      try {
        // Enumerate only — do not start WASAPI loopback until Start Mic
        const outs = devices.filter((d) => d.kind === "output");
        if (!outs.length && devices.length === 0) {
          errors.push("system: no playback devices listed (desktop required)");
        }
      } catch (err) {
        errors.push(`system: ${err instanceof Error ? err.message : String(err)}`);
      }
      mark("system_audio_preparation_completed");
    }

    const stt = await checkSttHealth(opts.localSttUrl, {
      force: true,
      warmup: opts.warmupModel !== false,
    });
    if (!stt.ok) {
      errors.push(`stt: ${stt.detail}`);
    } else if (!stt.modelLoaded) {
      errors.push("stt: model not loaded (server OK — first utterance may be slow)");
    }

    const micOk = !needMic || micPermission === "granted";
    const sysOk = !needSys || !errors.some((e) => e.startsWith("system:"));
    const coreOk = micOk && sysOk;
    let state: PrepState;
    if (coreOk && stt.ok && stt.modelLoaded && errors.length === 0) state = "ready";
    else if (coreOk) state = "partially_ready";
    else if (errors.length) state = "error";
    else state = "partially_ready";

    const detail =
      state === "ready"
        ? "Audio ready"
        : state === "partially_ready"
          ? `Partial: ${errors[0] ?? "STT optional"}`
          : errors[0] ?? "Prep failed";

    emit({
      state,
      micPermission,
      devices,
      stt,
      audioContextReady: Boolean(sharedCtx),
      errors,
      detail,
    });
    mark("audio_initialization_completed", state);
    return snapshot;
  })();

  try {
    return await prepPromise;
  } finally {
    prepPromise = null;
  }
}

export async function retryAudioPrep(opts: PrepareOpts): Promise<AudioPrepSnapshot> {
  snapshot = {
    ...snapshot,
    state: "not_initialized",
    errors: [],
    detail: "Retrying…",
  };
  return prepareAudioSubsystem(opts);
}
