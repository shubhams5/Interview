export interface SetupItem {
  id: string;
  ok: boolean;
  title: string;
  fix: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function hasOpenRouterKey(): boolean {
  return Boolean(import.meta.env.VITE_OPENROUTER_API_KEY?.trim());
}

export function speechOk(): boolean {
  const w = window as Window & {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function collectSetupStatus(): SetupItem[] {
  return [
    {
      id: "tauri",
      ok: isTauriRuntime(),
      title: "Desktop shell (Tauri)",
      fix: "Missing here. Install Rust on a machine where admin allows it, then see assistant/src-tauri/README.md. Browser mode still works.",
    },
    {
      id: "speech",
      ok: speechOk(),
      title: "Web Speech API present",
      fix: "Missing in this browser. Use Chrome/Edge, or use Type Q. Mic optional. OK here ≠ mic permission granted.",
    },
    {
      id: "openrouter",
      ok: hasOpenRouterKey(),
      title: "OpenRouter API key",
      fix: "Missing. Copy assistant/.env.example → .env and set VITE_OPENROUTER_API_KEY. Fast-path KB answers still work without it.",
    },
    {
      id: "kb",
      ok: true,
      title: "Knowledge base",
      fix: "Loaded from data/questions.v2.json",
    },
  ];
}
