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
  /** Explicit choice. Never auto-fallback after error — caller decides. */
  kind?: TranscriptionProviderKind | "auto";
  localSttUrl?: string;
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
        "WebView2 Web Speech unreliable. Start local STT server (scripts/local_stt_server.py) or use Type Q.",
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
 * Create provider for requested kind.
 * `auto`: local-http if healthy, else web-speech in browser, else throw with setup hint.
 * Does not silently switch after create — errors stay on chosen provider.
 */
export async function createTranscriptionProvider(
  opts: CreateProviderOptions = {}
): Promise<TranscriptionProvider> {
  const kind = opts.kind ?? "auto";
  const url = opts.localSttUrl || "http://127.0.0.1:8765";

  if (kind === "local-http") {
    return new LocalHttpSttProvider({ baseUrl: url });
  }
  if (kind === "web-speech") {
    if (!speechSupported()) {
      throw new Error("Web Speech API unsupported here — use Chrome/Edge or local-http STT.");
    }
    return new WebSpeechProvider();
  }

  // auto
  if (await LocalHttpSttProvider.probe(url)) {
    return new LocalHttpSttProvider({ baseUrl: url });
  }
  if (speechSupported() && !isTauriRuntime()) {
    return new WebSpeechProvider();
  }
  if (isTauriRuntime()) {
    throw new Error(
      "No STT provider ready. Start local server: python assistant/scripts/local_stt_server.py — or Type Q."
    );
  }
  throw new Error("No STT provider ready. Use Chrome/Edge for Web Speech, or Type Q.");
}
