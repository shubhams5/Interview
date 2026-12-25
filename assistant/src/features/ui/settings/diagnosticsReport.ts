import type { OverlaySettings } from "../../../types";

export interface RedactedDiagnosticsInput {
  appVersion: string;
  buildCommit: string;
  backendVersion: string;
  runtime: "desktop" | "browser";
  audioPrepState: string;
  sttLabel: string;
  sttReady: boolean;
  keysConfigured: {
    groq: boolean;
    gemini: boolean;
    openrouter: boolean;
  };
  settings: OverlaySettings;
  pipelineMarks: string;
  sttTimings: string;
  questionLatencies: string;
}

const NON_SECRET_SETTING_KEYS: readonly (keyof OverlaySettings)[] = [
  "themePreference",
  "opacity",
  "fontSizePx",
  "lineHeight",
  "answerFont",
  "displayMode",
  "windowWidth",
  "windowHeight",
  "topOffset",
  "horizontalAlign",
  "alwaysOnTop",
  "skipTaskbar",
  "frameless",
  "clickThrough",
  "audioInputMode",
  "sttProvider",
  "sttVocabBiasEnabled",
  "autoSubmitOnSilence",
  "questionTriggerMode",
  "autoSubmitCooldownMs",
  "pauseMs",
  "incompletePauseMs",
  "llmProviderMode",
  "answerLengthMode",
  "groqModel",
  "geminiModel",
  "primaryModel",
  "fallbackModel",
  "ollamaModel",
  "ollamaKeepAlive",
  "embeddingProvider",
  "rerankEnabled",
  "kbRelevanceThreshold",
  "sendPersonalContextToLlm",
  "showLatencySummary",
  "showShortcutBar",
  "persistHistory",
  "onboardingCompleted",
];

function redactLines(text: string): string {
  return (text || "")
    .replace(/(sk-[a-zA-Z0-9_-]{6,}|gsk_[a-zA-Z0-9_-]{6,}|AIza[a-zA-Z0-9_-]{6,})/g, "[redacted]")
    .replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, "Bearer [redacted]");
}

/** Build a redacted diagnostic report safe to copy and share. Never includes secrets or transcript/question text. */
export function buildRedactedDiagnosticsReport(input: RedactedDiagnosticsInput): string {
  const safeSettings: Record<string, unknown> = {};
  for (const key of NON_SECRET_SETTING_KEYS) {
    safeSettings[key] = input.settings[key];
  }
  const report = {
    generatedAt: new Date().toISOString(),
    versions: {
      app: input.appVersion,
      commit: input.buildCommit,
      backend: input.backendVersion || "offline",
      runtime: input.runtime,
    },
    statuses: {
      audioPrepState: input.audioPrepState,
      sttLabel: input.sttLabel,
      sttReady: input.sttReady,
      keysConfigured: {
        groq: Boolean(input.keysConfigured.groq),
        gemini: Boolean(input.keysConfigured.gemini),
        openrouter: Boolean(input.keysConfigured.openrouter),
      },
    },
    settings: safeSettings,
    timings: {
      pipelineMarks: redactLines(input.pipelineMarks),
      sttTimings: redactLines(input.sttTimings),
      questionLatencies: redactLines(input.questionLatencies),
    },
  };
  return JSON.stringify(report, null, 2);
}
