import type { OverlaySettings } from "../../types";

const KEY = "interview-assistant:overlay";

const defaults: OverlaySettings = {
  opacity: 0.9,
  alwaysOnTop: true,
  clickThrough: false,
  pauseMs: 900,
  fastPathThreshold: 12,
  hybridCacheThreshold: 0.72,
  embeddingProvider: "ngram-hash",
  sttProvider: "auto",
  localSttUrl: "http://127.0.0.1:8765",
  primaryModel: "",
  fallbackModel: "",
  sendPersonalContextToLlm: false,
};

export function loadSettings(): OverlaySettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(settings: OverlaySettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
