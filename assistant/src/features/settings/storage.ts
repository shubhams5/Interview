import type { OverlaySettings } from "../../types";

const KEY = "interview-assistant:overlay";

export const defaults: OverlaySettings = {
  opacity: 0.9,
  alwaysOnTop: true,
  clickThrough: false,
  skipTaskbar: true,
  frameless: true,
  ghostMode: true,
  topOffset: 48,
  windowWidth: 720,
  windowHeight: 280,
  horizontalAlign: "center",
  fontSizePx: 18,
  lineHeight: 1.45,
  answerFont: "proportional",
  displayMode: "compact",
  pauseMs: 450,
  incompletePauseMs: 2500,
  autoSubmitOnSilence: true,
  questionTriggerMode: "questionsOnly",
  autoSubmitCooldownMs: 3000,
  embeddingProvider: "ngram-hash",
  rerankEnabled: false,
  kbRelevanceThreshold: 0.5,
  sttProvider: "auto",
  localSttUrl: "http://127.0.0.1:8787",
  sttVocabBiasEnabled: true,
  sttInitialPrompt: "",
  sttHotwords: "",
  primaryModel: "",
  fallbackModel: "",
  llmProviderMode: "chain",
  ollamaBaseUrl: "http://127.0.0.1:11434/v1",
  ollamaModel: "qwen2.5:3b",
  ollamaKeepAlive: "30m",
  groqModel: "openai/gpt-oss-20b",
  geminiModel: "gemini-4-neon",
  answerLengthMode: "auto",
  sendPersonalContextToLlm: false,
  audioInputMode: "microphone",
  playbackDeviceId: "",
  themePreference: "system",
  showLatencySummary: false,
  showShortcutBar: true,
  persistHistory: false,
  onboardingCompleted: false,
};

export function loadSettings(): OverlaySettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    delete parsed.answerMaxHeightPx;
    delete parsed.fastPathThreshold;
    delete parsed.hybridCacheThreshold;
    const merged = { ...defaults, ...parsed } as OverlaySettings;
    if (merged.geminiModel === "gemini-2.0-flash") {
      merged.geminiModel = defaults.geminiModel;
    }
    // Phase 2: STT moved into FastAPI :8787 — migrate legacy Flask default
    if (merged.localSttUrl === "http://127.0.0.1:8765") {
      merged.localSttUrl = "http://127.0.0.1:8787";
    }
    if (merged.answerFont !== "monospace" && merged.answerFont !== "proportional") {
      merged.answerFont = defaults.answerFont;
    }
    if (typeof merged.showShortcutBar !== "boolean") {
      merged.showShortcutBar = defaults.showShortcutBar;
    }
    if (typeof merged.persistHistory !== "boolean") {
      merged.persistHistory = defaults.persistHistory;
    }
    if (typeof merged.onboardingCompleted !== "boolean") {
      merged.onboardingCompleted = defaults.onboardingCompleted;
    }
    return merged;
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(settings: OverlaySettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
