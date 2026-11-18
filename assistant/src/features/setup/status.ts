import { credentialStatus } from "../llm/credentials";
import { LocalHttpSttProvider } from "../transcription/localHttp";
import { speechSupported } from "../transcription/speech";
import { isTauriRuntime } from "./runtime";

export { isTauriRuntime } from "./runtime";

export interface SetupItem {
  id: string;
  ok: boolean;
  title: string;
  fix: string;
}

/** Sync check for Vite-bundled key only — prefer async credentialStatus */
export function hasOpenRouterKey(): boolean {
  const vite = Boolean(import.meta.env.VITE_OPENROUTER_API_KEY?.trim());
  try {
    if (localStorage.getItem("interview-assistant:openrouter-key")?.trim()) return true;
  } catch {
    /* ignore */
  }
  return vite;
}

export function speechOk(): boolean {
  return speechSupported();
}

export function collectSetupStatus(): SetupItem[] {
  return [
    {
      id: "tauri",
      ok: isTauriRuntime(),
      title: "Desktop shell (Tauri)",
      fix: "Missing here. Install Rust, then npm run tauri:dev from assistant/. Browser mode still works.",
    },
    {
      id: "speech",
      ok: speechOk() && !isTauriRuntime(),
      title: isTauriRuntime()
        ? "Mic STT (local server or browser)"
        : "Web Speech API present",
      fix: isTauriRuntime()
        ? "WebView2 Web Speech unreliable. Start python scripts/local_stt_server.py or use Type Q / browser npm run dev."
        : "Missing in this browser. Use Chrome/Edge, local STT server, or Type Q.",
    },
    {
      id: "openrouter",
      ok: hasOpenRouterKey(),
      title: "OpenRouter API key",
      fix: "Missing. Use Settings to save key (desktop: OS keyring). Browser dev: .env VITE_OPENROUTER_API_KEY (bundled — not for production).",
    },
    {
      id: "kb",
      ok: true,
      title: "Knowledge base",
      fix: "Loaded from data/questions.v2.json",
    },
  ];
}

/** Async refresh including local STT probe + keyring */
export async function collectSetupStatusAsync(localSttUrl: string): Promise<SetupItem[]> {
  const base = collectSetupStatus();
  const localOk = await LocalHttpSttProvider.probe(localSttUrl);
  const creds = await credentialStatus();

  return base.map((item) => {
    if (item.id === "speech") {
      if (localOk) {
        return {
          ...item,
          ok: true,
          title: "Local STT server",
          fix: `OK at ${localSttUrl}`,
        };
      }
      return item;
    }
    if (item.id === "openrouter") {
      return {
        ...item,
        ok: creds.hasKey,
        title: `OpenRouter key (${creds.source})`,
        fix: creds.hasKey
          ? creds.bundledRisk
            ? "Key from VITE_ env — embedded in frontend build. Prefer Settings / keyring."
            : `Stored via ${creds.source}`
          : item.fix,
      };
    }
    return item;
  });
}
