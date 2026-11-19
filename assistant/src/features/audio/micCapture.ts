import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime } from "../setup/runtime";
import type { SystemAudioChunk, SystemCaptureStatus } from "./types";

const EVENT = "assistant-mic-audio";

/** Same shape as system capture status — reused for mic. */
export type MicCaptureStatus = SystemCaptureStatus;

export async function startMicCaptureNative(
  deviceId?: string | null
): Promise<MicCaptureStatus> {
  if (!isTauriRuntime()) {
    throw new Error("Native mic requires the desktop (Tauri) app on Windows.");
  }
  return invoke<MicCaptureStatus>("start_mic_capture", {
    deviceId: deviceId || null,
  });
}

export async function stopMicCaptureNative(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("stop_mic_capture");
}

export async function micCaptureStatus(): Promise<MicCaptureStatus | null> {
  if (!isTauriRuntime()) return null;
  return invoke<MicCaptureStatus>("mic_capture_status");
}

export async function listenMicAudio(
  onChunk: (chunk: SystemAudioChunk) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<SystemAudioChunk>(EVENT, (event) => {
    onChunk(event.payload);
  });
}
