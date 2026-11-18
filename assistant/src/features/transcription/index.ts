import { MultiSourceSttProvider } from "../audio/multiSourceProvider";
import { getCachedSttHealth } from "../audio/sttHealth";
import type { AudioInputMode } from "../audio/types";
import { isTauriRuntime } from "../setup/runtime";
import { LocalHttpSttProvider } from "./localHttp";
import { speechSupported, WebSpeechProvider } from "./speech";
import type {
  TranscriptionProvider,
  TranscriptionProviderKind,
  TranscriptionStatus,
} from "./types";

export type { TranscriptionProvider, TranscriptionProviderKind, TranscriptionStatus };
export { LocalHttpSttProvider } from "./localHttp";
export { speechSupported, WebSpeechProvider } from "./speech";

export interface CreateProviderOptions {
  kind?: TranscriptionProviderKind | "auto";
  localSttUrl?: string;
  audioInputMode?: AudioInputMode;
  playbackDeviceId?: string;
  autoCommitOnSilence?: boolean;
}

export async function resolveTranscriptionStatus(
  localSttUrl = "http://127.0.0.1:8765"
): Promise<TranscriptionStatus> {
  const localOk = await LocalHttpSttProvider.probe(localSttUrl);
  if (localOk) {
    return {
      kind: "local-http",
      label: "Local STT (HTTP)",
      ready: true,
      detail: `Server OK at ${localSttUrl}`,
    };
  }

  if (speechSupported() && !isTauriRuntime()) {
    return {
      kind: "web-speech",
      label: "Web Speech API",
      ready: true,
      detail: "Browser Web Speech available",
    };
  }

  if (isTauriRuntime()) {
    return {
      kind: "none",
      label: "No desktop STT",
      ready: false,
      detail:
        "WebView2 Web Speech unreliable. Start local STT server (scripts/local_stt_server.py) or Type Q.",
    };
  }

  return {
    kind: "none",
    label: "No STT",
    ready: false,
    detail: "Web Speech missing. Use Chrome/Edge or Type Q.",
  };
}

/**
 * Create STT provider.
 * Desktop + local STT → MultiSource (mic and/or WASAPI loopback).
 * Browser → Web Speech or LocalHttp mic-only.
 */
export async function createTranscriptionProvider(
  opts: CreateProviderOptions = {}
): Promise<TranscriptionProvider> {
  const kind = opts.kind ?? "auto";
  const url = opts.localSttUrl || "http://127.0.0.1:8765";
  const mode = opts.audioInputMode ?? "microphone";

  const cachedOk = getCachedSttHealth()?.ok;
  const useLocalHttp =
    kind === "local-http" ||
    (kind === "auto" && (cachedOk ?? (await LocalHttpSttProvider.probe(url))));

  const autoCommit = opts.autoCommitOnSilence ?? true;

  if (useLocalHttp && isTauriRuntime()) {
    return new MultiSourceSttProvider({
      baseUrl: url,
      mode,
      playbackDeviceId: opts.playbackDeviceId,
      autoCommitOnSilence: autoCommit,
    });
  }

  if (kind === "local-http" || useLocalHttp) {
    if (mode === "system" || mode === "both") {
      throw new Error(
        "System audio requires the desktop Tauri app on Windows. Use microphone mode in browser."
      );
    }
    return new LocalHttpSttProvider({ baseUrl: url, autoCommitOnSilence: autoCommit });
  }

  if (kind === "web-speech") {
    if (!speechSupported()) {
      throw new Error("Web Speech API unsupported — use Chrome/Edge or local-http STT.");
    }
    const p = new WebSpeechProvider();
    p.setAutoCommitOnSilence(autoCommit);
    return p;
  }

  // auto fallback
  if (speechSupported() && !isTauriRuntime()) {
    const p = new WebSpeechProvider();
    p.setAutoCommitOnSilence(autoCommit);
    return p;
  }
  if (isTauriRuntime()) {
    throw new Error(
      "No STT provider ready. Start python scripts/local_stt_server.py — or Type Q."
    );
  }
  throw new Error("No STT provider ready. Use Chrome/Edge for Web Speech, or Type Q.");
}
