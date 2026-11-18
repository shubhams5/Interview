import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime } from "../setup/runtime";
import type { AudioDeviceInfo, SystemAudioChunk, SystemCaptureStatus } from "./types";

const EVENT = "assistant-system-audio";

export async function listAudioDevices(): Promise<AudioDeviceInfo[]> {
  if (!isTauriRuntime()) return [];
  return invoke<AudioDeviceInfo[]>("list_audio_devices");
}

export async function startSystemCapture(deviceId?: string | null): Promise<SystemCaptureStatus> {
  if (!isTauriRuntime()) {
    throw new Error("System audio requires the desktop (Tauri) app on Windows.");
  }
  return invoke<SystemCaptureStatus>("start_system_capture", {
    deviceId: deviceId || null,
  });
}

export async function stopSystemCapture(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("stop_system_capture");
}

export async function systemCaptureStatus(): Promise<SystemCaptureStatus | null> {
  if (!isTauriRuntime()) return null;
  return invoke<SystemCaptureStatus>("system_capture_status");
}

export async function listenSystemAudio(
  onChunk: (chunk: SystemAudioChunk) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<SystemAudioChunk>(EVENT, (event) => {
    onChunk(event.payload);
  });
}
