import type { OverlaySettings } from "../../types";

const KEY = "interview-assistant:overlay";

const defaults: OverlaySettings = { opacity: 0.9 };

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
